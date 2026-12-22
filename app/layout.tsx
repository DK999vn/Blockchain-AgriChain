import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource-variable/big-shoulders'
import './tailwind.css'
import './motion.css'
export default function Layout({children}:{children:React.ReactNode}){
 return <html lang="vi"><head><title>AgriChain · Đắk Lắk</title></head><body>{children}</body></html>
}
