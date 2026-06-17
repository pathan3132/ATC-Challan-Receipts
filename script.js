const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwHueTkIIyoi-8jcuQpjJeXoy8b6C_59qLCOiaELA9GX6Z62JGp-_cyBANFIIfZYoU/exec"; 

window.onload = function() {
    fetchNextBillNumber();
    document.getElementById('date').valueAsDate = new Date();
};

async function fetchNextBillNumber() {
    try {
        const response = await fetch(WEB_APP_URL);
        const nextId = await response.text();
        document.getElementById('billNo').value = nextId;
    } catch (err) {
        document.getElementById('billNo').value = "ATC-1001"; 
    }
}

function formatINR(amount) {
    return new Intl.NumberFormat('en-IN', {
        maximumFractionDigits: 2,
        minimumFractionDigits: 2
    }).format(amount);
}

function updateBalance() {
    const cap = parseFloat(document.getElementById('capacity').value) || 0;
    const rate = parseFloat(document.getElementById('rate').value) || 0;
    const freight = cap * rate;
    document.getElementById('freight').value = freight.toFixed(2);

    const comm = parseFloat(document.getElementById('comm').value) || 0;
    const rtgs = parseFloat(document.getElementById('rtgs').value) || 0;
    const cutting = parseFloat(document.getElementById('cutting').value) || 0;
    const shortage = parseFloat(document.getElementById('shortage').value) || 0;

    const netAccount = freight - (comm + rtgs + cutting + shortage);
    document.getElementById('inAccountDisplay').innerText = "₹ " + formatINR(netAccount);
    return { freight, netAccount, cap, rate };
}

document.querySelectorAll('input[type="number"]').forEach(el => {
    el.addEventListener('input', updateBalance);
});

document.getElementById('atcForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const btn = document.getElementById('submitBtn');
    const calc = updateBalance();

    const data = {
        billNo: document.getElementById('billNo').value,
        date: document.getElementById('date').value,
        lorryNo: document.getElementById('lorryNo').value,
        dContact: document.getElementById('dContact').value || "N/A",
        oContact: document.getElementById('oContact').value || "N/A",
        from: document.getElementById('from').value,
        to: document.getElementById('to').value,
        party: document.getElementById('party').value,
        material: document.getElementById('material').value || "N/A",
        capacity: calc.cap,
        rate: calc.rate,
        freight: calc.freight.toFixed(2),
        comm: document.getElementById('comm').value || 0,
        rtgs: document.getElementById('rtgs').value || 0,
        cutting: document.getElementById('cutting').value || 0,
        shortage: document.getElementById('shortage').value || 0,
        inAccount: calc.netAccount.toFixed(2),
        remark: document.getElementById('remark').value || "N/A"
    };

    // Mapping to PDF Template
    document.getElementById('p-bill').innerText = data.billNo;
    document.getElementById('p-date').innerText = data.date;
    document.getElementById('p-lorry').innerText = data.lorryNo;
    document.getElementById('p-dContact').innerText = data.dContact;
    document.getElementById('p-oContact').innerText = data.oContact;
    document.getElementById('p-party').innerText = data.party;
    document.getElementById('p-from').innerText = data.from;
    document.getElementById('p-to').innerText = data.to;
    document.getElementById('p-material').innerText = data.material;
    document.getElementById('p-capacity').innerText = data.capacity;
    document.getElementById('p-rate').innerText = formatINR(data.rate);
    document.getElementById('p-freight').innerText = formatINR(data.freight);
    document.getElementById('p-comm').innerText = formatINR(data.comm);
    document.getElementById('p-rtgs').innerText = formatINR(data.rtgs);
    document.getElementById('p-cutting').innerText = formatINR(data.cutting);
    document.getElementById('p-shortage').innerText = formatINR(data.shortage);
    document.getElementById('p-total').innerText = formatINR(data.inAccount);
    document.getElementById('p-remark').innerText = data.remark;

    btn.innerText = "Processing...";
    btn.disabled = true;

    try {
        // --- 1. SEND DATA TO GOOGLE SHEET ---
        // Ye part pehle missing tha
        const sheetResponse = await fetch(WEB_APP_URL, {
            method: 'POST',
            body: JSON.stringify(data)
        });

        if (!sheetResponse.ok) throw new Error('Sheet Save Failed');

        // --- 2. GENERATE AND DOWNLOAD PDF ---
        const opt = {
            margin: 0,
            filename: `ATC_${data.billNo}.pdf`,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { 
                scale: 2, 
                useCORS: true, 
                logging: false,
                letterRendering: true,
                scrollY: 0,
                scrollX: 0
            },
            jsPDF: { 
                unit: 'px', 
                format: [794, 1123], 
                orientation: 'portrait',
                putOnlyUsedFonts: true
            }
        };

        const element = document.getElementById('pdf-content');
        const wrapper = document.getElementById('pdf-wrapper');
        
        // Temporarily make it visible for capture
        wrapper.style.opacity = "1";
        wrapper.style.zIndex = "9999";
        wrapper.style.pointerEvents = "auto";

        await html2pdf().set(opt).from(element).save();

        // Hide it back
        wrapper.style.opacity = "0";
        wrapper.style.zIndex = "-1";
        wrapper.style.pointerEvents = "none";
        
        alert("Success: Saved to Sheet & PDF Downloaded!");
        location.reload(); 

    } catch (err) {
        console.error(err);
        alert("Error: Data could not be saved or PDF failed!");
        btn.disabled = false;
        btn.innerText = "Save Data & Download PDF";
    }
});