// Design tokens for AgriChain. Components in app/tailwind.css read these through theme(); nothing else defines colors.
// Names come from the place: basalt soil, robusta leaf, highland mist, and the coffee cherry as it ripens.
module.exports={
 content:['./app/**/*.{ts,tsx}','./lib/**/*.ts'],
 corePlugins:{preflight:false},
 theme:{
  screens:{desk:'980px',tab:'720px',phone:'650px'},
  extend:{
   colors:{
    mist:{DEFAULT:'#EAF0EE',deep:'#DCE6E2'},sheet:'#FFFFFF',ink:'#2B1511',muted:'#665853',
    line:{DEFAULT:'#CFDAD6',field:'#94A59F'},
    soil:{DEFAULT:'#3B1712',light:'#54251C',text:'#EBD9D2'},
    leaf:{DEFAULT:'#0E5A45',dark:'#0A4334',tint:'#DDEFE7'},
    ripe:{DEFAULT:'#F5B81F',dark:'#DDA20E',tint:'#FFF0C9',text:'#6B4700'},
    cherry:{DEFAULT:'#B3141B',dark:'#8F0F15',tint:'#FBE3E1',text:'#8F0F15'}
   },
   fontFamily:{sans:['"Be Vietnam Pro"','"Segoe UI"','Arial','sans-serif'],lot:['"Big Shoulders Variable"','"Be Vietnam Pro"','sans-serif']}
  }
 }
}
