// Design tokens for AgriChain. Components in app/tailwind.css read these through theme(); nothing else defines colors.
module.exports={
 content:['./app/**/*.{ts,tsx}','./lib/**/*.ts'],
 corePlugins:{preflight:false},
 theme:{
  screens:{desk:'980px',tab:'720px',phone:'650px'},
  extend:{
   colors:{
    paper:'#f5f6ef',card:'#ffffff',ink:'#163d33',muted:'#63766e',code:'#617269',
    line:{DEFAULT:'#dfe6dc',row:'#e8ede6',entry:'#e0e7dd',field:'#dae3d9',trail:'#91bb81'},
    forest:{header:'#123c32',hero:'#174d40',button:'#19513e',stat:'#164936',nav:'#34594d',link:'#c4d7cc',soft:'#265847',meter:'#5b8467',meterOk:'#608668'},
    lime:{DEFAULT:'#d3ed93',bright:'#d0eb84',hero:'#e3eee3',stat:'#daeddb'},
    mist:{DEFAULT:'#eef4e9',copy:'#eef3ea',hover:'#f6faee'},
    ok:{text:'#1c6643',bg:'#e3f4dc'},
    caution:{text:'#905714',bg:'#fff1d4'},
    danger:{text:'#a52e22',bg:'#ffe5de',strong:'#b3402a',button:'#ae3928'},
    focus:'#a97638',entry:'#73452c'
   },
   borderRadius:{card:'18px',hero:'22px',pill:'24px',control:'10px',notice:'13px'},
   fontFamily:{sans:['"Segoe UI"','Arial','sans-serif']}
  }
 }
}
