// start: the page's canvas and WebGL2. Everything after this runs only when WebGL2 is there.
{
const $=i=>document.getElementById(i), cv=$('c');
const gl=cv.getContext('webgl2',{antialias:true,alpha:false});
if(!gl){$('nogl').hidden=false;$('read').textContent='';}
else{
