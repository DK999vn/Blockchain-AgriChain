function validate(m){
 const bad=msg=>{throw Error(msg)}
 if(!m||typeof m!=='object'||typeof m.id!=='string'||!/^[A-Z0-9-]{1,32}$/.test(m.id))bad('Mã lô không hợp lệ.')
 for(const key of ['area','variety','farm'])if(typeof m[key]!=='string'||!m[key].trim()||m[key].length>100)bad('Thiếu thông tin nông trại, vùng hoặc giống.')
 for(const [key,max] of [['lat',90],['lng',180],['weight',100000000]]){
  const x=m[key]
  if(!['string','number'].includes(typeof x)||!(/^-?\d+(\.\d{1,6})?$/.test(String(x)))||Math.abs(+x)>max)bad('Kiểm tra tọa độ và khối lượng.')
 }
 if(+m.weight<=0||!/^\d+(\.\d{1,3})?$/.test(String(m.weight)))bad('Nhập khối lượng dương, tối đa 3 số thập phân.')
 const date=new Date(m.date+'T00:00:00Z')
 if(!/^\d{4}-\d\d-\d\d$/.test(m.date)||!(date.getTime()>0)||date.toISOString().slice(0,10)!==m.date||date.getTime()>Date.now())bad('Ngày thu hoạch không hợp lệ.')
 if(!['VietGAP','COA'].includes(m.kind)||!['application/pdf','image/png','image/jpeg'].includes(m.mime)||typeof m.doc!=='string'||!m.doc.startsWith('data:'+m.mime+';base64,'))bad('Cần chứng từ PDF, JPEG hoặc PNG.')
 const raw=m.doc.split(',')[1]
 if(m.doc.split(',').length!==2||raw.length>2796204||raw.length%4||!/^[A-Za-z0-9+/]+={0,2}$/.test(raw))bad('Dữ liệu tệp không hợp lệ.')
 const file=atob(raw)
 if(file.length>2097152||file.length<16)bad('Tệp phải hợp lệ và không quá 2 MB.')
 if(m.mime==='application/pdf'?!file.startsWith('%PDF-')||!file.trimEnd().endsWith('%%EOF'):m.mime==='image/png'?!file.startsWith('\x89PNG\r\n\x1a\n')||file.slice(12,16)!=='IHDR'||file.slice(-8,-4)!=='IEND':!file.startsWith('\xff\xd8\xff')||!file.endsWith('\xff\xd9'))bad('Nội dung tệp không khớp định dạng.')
 return true
}
module.exports={validate}
