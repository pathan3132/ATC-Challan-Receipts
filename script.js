const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwHueTkIIyoi-8jcuQpjJeXoy8b6C_59qLCOiaELA9GX6Z62JGp-_cyBANFIIfZYoU/exec"; 

const $ = id => document.getElementById(id);
const num = id => parseFloat($(id).value) || 0;
const round = n => Math.round(n * 100) / 100;
const formatINR = n => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
let saved = false; // PDF fail hone par dobara Sheet me entry na ho

window.onload = function () {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    $('date').value = d.toISOString().slice(0, 10);
    fetchNextBillNumber();
    updateBalance();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
};

async function fetchNextBillNumber() {
    try {
        const res = await fetch(WEB_APP_URL);
        const id = (await res.text()).trim();
        if (!res.ok || !id || id.length > 30 || id.startsWith('<')) throw new Error('Invalid bill number');
        $('billNo').value = id;
    } catch (err) {
        // Fixed number se duplicate bill banta tha, isliye haath se bharein
        $('billNo').value = '';
        $('billNo').readOnly = false;
        $('billNo').placeholder = 'Bill number likhein';
    }
}

function updateBalance() {
    const cap = num('capacity'), rate = num('rate');
    const freight = round(cap * rate);
    const deductions = [
        ['Commission' + ($('material').value ? ` (${$('material').value})` : ''), num('comm')],
        ['Old Commission', num('oldComm')],
        ['TDS', num('tds')],
        ['Advance Paid' + ($('advanceBy').value ? ` (${$('advanceBy').value})` : ''), num('advance')]
    ];
    const total = round(deductions.reduce((sum, d) => sum + d[1], 0));
    const balance = round(freight - total);
    $('freight').value = formatINR(freight);
    $('f-lorry').textContent = $('lorryNo').value.toUpperCase();
    $('f-rate').textContent = formatINR(rate);
    $('f-qty').textContent = cap;
    $('f-total').textContent = formatINR(freight);
    $('f-deductions').textContent = formatINR(total);
    $('f-words').textContent = amountInWords(balance);
    $('inAccountDisplay').innerText = '₹ ' + formatINR(balance);
    return { cap, rate, freight, deductions, total, balance };
}

function words(n) {
    const one = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const ten = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
    if (n < 20) return one[n];
    if (n < 100) return (ten[Math.floor(n / 10)] + ' ' + one[n % 10]).trim();
    for (const [v, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']]) {
        if (n >= v) return (words(Math.floor(n / v)) + ' ' + name + ' ' + words(n % v)).trim();
    }
}

function amountInWords(amount) {
    const paise = Math.round(Math.abs(amount) * 100);
    const r = Math.floor(paise / 100), p = paise % 100;
    return (amount < 0 ? 'Minus ' : '') + 'Rupees ' + (words(r) || 'Zero') + (p ? ' and ' + words(p) + ' Paise' : '') + ' Only.';
}

// MH 20 AB 0000: 2 letter, 2 number, 1-3 letter, 4 number
function formatVehicle(v) {
    const raw = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return raw.match(/^([A-Z]{0,2})([0-9]{0,2})([A-Z]{0,3})([0-9]{0,4})/).slice(1).filter(Boolean).join(' ');
}

// Cursor wahi rahe jahan type kar rahe hain
$('lorryNo').addEventListener('input', function () {
    let count = this.value.slice(0, this.selectionStart).replace(/[^a-z0-9]/gi, '').length;
    this.value = formatVehicle(this.value);
    let pos = 0;
    while (count > 0 && pos < this.value.length) if (this.value[pos++] !== ' ') count--;
    this.setSelectionRange(pos, pos);
});

// Baaki text fields: capital, extra space aur galat symbol hata do
document.querySelectorAll('input.text').forEach(el => el.addEventListener('input', () => {
    const pos = el.selectionStart;
    const clean = s => s.toUpperCase().replace(/[^A-Z0-9 .,&()\/-]/g, '').replace(/^ +/, '').replace(/ {2,}/g, ' ');
    const before = clean(el.value.slice(0, pos));
    el.value = clean(el.value);
    el.setSelectionRange(before.length, before.length);
}));

$('atcForm').addEventListener('input', updateBalance);

$('atcForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const btn = $('submitBtn');
    const c = updateBalance();
    if (!$('billNo').value.trim() || $('billNo').value === 'Loading...') return alert('Bill number abhi nahi hai.');
    if (c.balance < 0 && !confirm('Balance minus me hai. Phir bhi save karein?')) return;

    const data = {};
    ['billNo', 'date', 'lorryNo', 'from', 'to', 'material', 'advanceBy']
        .forEach(id => data[id] = $(id).value.trim().toUpperCase() || 'N/A');
    if ([data.from, data.to, data.material].includes('N/A')) return alert('From, To aur Material bharein.');
    ['comm', 'oldComm', 'tds', 'advance'].forEach(id => data[id] = num(id));
    Object.assign(data, { party: 'ATC TRANSPORT', dContact: 'N/A', oContact: 'N/A', remark: 'N/A', rtgs: 0, cutting: 0, shortage: 0, capacity: c.cap, rate: c.rate, freight: c.freight.toFixed(2), inAccount: c.balance.toFixed(2) });

    const set = (id, text) => $(id).textContent = text;
    set('p-bill', data.billNo);
    set('p-date', new Date(data.date + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }));
    set('p-lorry', data.lorryNo);
    set('p-lorry2', data.lorryNo);
    set('p-from', data.from);
    set('p-to', data.to);
    set('p-material', data.material);
    set('p-basis', `₹${c.rate.toLocaleString('en-IN')} × ${c.cap}`);
    set('p-rate', formatINR(c.rate));
    set('p-capacity', c.cap);
    set('p-freight', formatINR(c.freight));
    set('p-total', '₹ ' + formatINR(c.balance));
    set('p-words', amountInWords(c.balance));
    set('p-footer', `ATC TRANSPORT — Freight Memo (${data.lorryNo})`);

    const tbody = $('p-deductions');
    tbody.textContent = '';
    const row = (label, value, strong) => {
        const tr = tbody.insertRow();
        if (strong) tr.className = 'strong';
        tr.insertCell().textContent = label;
        const cell = tr.insertCell();
        cell.textContent = value;
        if (value.startsWith('−')) cell.className = 'less';
    };
    row('Total Freight Amount', formatINR(c.freight), true);
    c.deductions.forEach(d => row('Less: ' + d[0], '− ' + formatINR(d[1])));
    row('Total Deductions & Advance', formatINR(c.total), true);

    btn.disabled = true;
    btn.innerText = 'Processing...';
    const wrapper = $('pdf-wrapper');
    try {
        if (!saved) {
            const res = await fetch(WEB_APP_URL, { method: 'POST', body: JSON.stringify(data) });
            if (!res.ok) throw new Error('Sheet Save Failed');
            saved = true;
        }
        await document.fonts.ready;
        window.scrollTo(0, 0);
        wrapper.style.opacity = '1';
        wrapper.style.zIndex = '9999';
        await html2pdf().set({
            margin: 0,
            filename: `ATC Transport Bill - ${data.lorryNo.replace(/[^A-Z0-9]/g, '')}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0 },
            jsPDF: { unit: 'px', format: [794, 1123], orientation: 'portrait', hotfixes: ['px_scaling'] }
        }).from($('pdf-content')).save();
        alert('Success: Saved to Sheet & PDF Downloaded!');
        location.reload();
    } catch (err) {
        console.error(err);
        alert(saved ? 'Data save ho gaya, PDF nahi bana. Button dobara dabayein.' : 'Error: Data save nahi hua.');
        btn.disabled = false;
        btn.innerText = saved ? 'Download PDF' : 'Save Data & Download PDF';
    } finally {
        wrapper.style.opacity = '0';
        wrapper.style.zIndex = '-1';
    }
});
