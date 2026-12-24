// Even headless Chrome can clip or reposition the Windows desktop cursor.
// Exercise the game's existing fallback before any page script runs, including
// on reload and on navigation from Motion Lab. Playwright mouse events still work.
export async function newGamePage(browser,options){
  const page=await browser.newPage(options)
  await page.addInitScript(()=>{
    Object.defineProperty(Element.prototype,'requestPointerLock',{
      value:undefined, writable:false, configurable:false
    })
  })
  return page
}
