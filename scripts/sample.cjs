const fs=require('fs')
const stream='BT /F1 24 Tf 50 730 Td (DEMO - AgriChain) Tj 0 -45 Td /F1 14 Tf (Sample COA - Dak Lak Robusta) Tj 0 -28 Td (Educational use only. Not a valid certificate.) Tj ET'
const items=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count 1 /Kids [3 0 R] >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream']
let pdf='%PDF-1.4\n',offsets=''
items.forEach((item,i)=>{offsets+=String(pdf.length).padStart(10,'0')+' 00000 n \n';pdf+=(i+1)+' 0 obj\n'+item+'\nendobj\n'})
pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF'
fs.writeFileSync('public/DEMO.pdf',pdf)
