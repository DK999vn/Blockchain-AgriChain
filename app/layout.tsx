import './tailwind.css'
export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="vi"><head><title>AgriChain · Đắk Lắk</title><link rel="stylesheet" href="/style.css"/></head><body>{children}</body></html>
}
