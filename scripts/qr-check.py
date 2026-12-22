"""Linux QA: render actual QR SVG, decode pixels using libzbar, verify HTTP and batch."""
import ctypes as C, json, tempfile, subprocess, os, urllib.request as http
from pathlib import Path
import fitz
base=Path(__file__).resolve().parents[1]
z=C.CDLL('libzbar.so.0')
P,I,S=C.c_void_p,C.c_int,C.c_char_p
def api(name,result,*params):
 f=getattr(z,'zbar_'+name);f.argtypes=params;f.restype=result;return f
def decode(svg,path):
 with fitz.open(stream=svg,filetype='svg') as doc:
  image=doc[0].get_pixmap(matrix=fitz.Matrix(10,10),colorspace=fitz.csGRAY,alpha=False)
  image.save(path)
  pixels=image.samples
 scanner=api('image_scanner_create',P)()
 frame=api('image_create',P)()
 try:
  api('image_set_format',None,P,C.c_ulong)(frame,int.from_bytes(b'Y800','little'))
  api('image_set_size',None,P,I,I)(frame,image.width,image.height)
  api('image_set_data',None,P,S,C.c_ulong,P)(frame,pixels,len(pixels),None)
  assert api('scan_image',I,P,P)(scanner,frame)==1
  symbol=api('image_first_symbol',P,P)(frame)
  return api('symbol_get_data',S,P)(symbol).decode()
 finally:
  api('image_destroy',None,P)(frame)
  api('image_scanner_destroy',None,P)(scanner)
with tempfile.TemporaryDirectory() as tmp:
 proc=subprocess.Popen(['node',str(base/'demo.cjs')],cwd=tmp,env={**os.environ,'PORT':'32891','HOST':'127.0.0.1'},stdout=subprocess.PIPE)
 try:
  assert proc.stdout.readline()
  origin='http://127.0.0.1:32891'
  def read(url):return http.urlopen(url,timeout=4).read()
  for key,state in [('DL-2602',2),('DL-2603',4),('DL-2608',6)]:
   url=origin+'/verify/'+key
   actual=decode(read(origin+'/qr?url='+url),str(base/'evidence'/(key+'.png')))
   assert actual==url
   assert b'_next/static' in read(actual)
   b=next(x for x in json.loads(read(origin+'/api/batches')) if x['id']==actual.split('/')[-1])
   assert b['match'] and b['state']==state
   print('PASS',actual,'state',state,'verified via SVG -> grayscale -> ZBar -> HTTP + API')
 finally:proc.terminate();proc.wait()
