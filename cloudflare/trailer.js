const film=document.getElementById('film'),watch=document.getElementById('watch')
function showControls(){
  film.controls=true
  watch.hidden=true
}
function failed(){
  showControls()
  document.getElementById('error').hidden=false
}
if(film.error)failed()
else{
  film.controls=false
  watch.hidden=false
  film.addEventListener('error',failed)
  film.addEventListener('play',showControls)
  watch.addEventListener('click',()=>{
    showControls()
    film.play().catch(err=>{if(err.name==='NotSupportedError')failed()})
    film.focus({preventScroll:true})
  })
}
