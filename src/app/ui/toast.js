import { $, esc } from '../dom.js';

let toastT;

function toastEl(){let el=$('#toast');if(!el){el=document.createElement('div');el.id='toast';el.className='toast';el.setAttribute('role','status');document.body.appendChild(el)}return el}

function toast(msg){const el=toastEl();
  el.textContent=msg;el.classList.remove('hidden');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.add('hidden'),7000)}

// Stage 3 (§6.6): a message with one action button (Undo), shown for `ms`.
const ACTION_STYLE='background:none;border:none;color:#9fc1ff;font:inherit;text-decoration:underline;cursor:pointer;margin-left:14px;padding:0';
function toastAction(msg,label,onAction,ms=5000){const el=toastEl();
  el.innerHTML=`<span>${esc(msg)}</span><button type="button" data-toast-action style="${ACTION_STYLE}">${esc(label)}</button>`;
  el.querySelector('[data-toast-action]').onclick=()=>{clearTimeout(toastT);el.classList.add('hidden');onAction()};
  el.classList.remove('hidden');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.add('hidden'),ms)}

// Spec 4.5: an open Already-know / Skip toast is closed by the undo button.
function hideToast(){const el=$('#toast');if(el){clearTimeout(toastT);el.classList.add('hidden')}}

export { toastT, toast, toastAction, hideToast };
