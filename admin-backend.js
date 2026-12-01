(() => {
  const cfg = window.SONAVIA_SUPABASE || {};
  const loginBox = document.getElementById('adminLogin');
  const app = document.getElementById('adminShell');
  const msg = document.getElementById('adminLoginMsg');
  const setMsg = (s) => { if (msg) msg.textContent = s; };
  if (!cfg.url || !cfg.anonKey || cfg.url.includes('YOUR_') || cfg.anonKey.includes('YOUR_')) {
    setMsg('Supabase setup pending: add Project URL and publishable/anon key in supabase-config.js.');
    return;
  }
  if (!window.supabase?.createClient) { setMsg('Supabase library could not load. Check internet connection.'); return; }
  const db = window.supabase.createClient(cfg.url, cfg.anonKey);
  const money = n => '₹' + Number(n || 0).toFixed(2);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const statusOptions = ['pending','accepted','preparing','assigned','out_for_delivery','delivered','cancelled'];
  let staff = [];
  async function loadAdmin() {
    const { data: orders, error: oe } = await db.from('orders').select('*').order('created_at',{ascending:false}).limit(100);
    if (oe) throw oe;
    const { data: products, error: pe } = await db.from('products').select('*').order('created_at',{ascending:false}).limit(100);
    if (pe) throw pe;
    const { data: profiles, error: ce } = await db.from('profiles').select('id,full_name,phone,role').order('created_at',{ascending:false}).limit(100);
    if (ce) throw ce;
    const { data: ds, error: de } = await db.from('delivery_staff').select('*').order('created_at',{ascending:false});
    if (de) throw de;
    staff = ds || [];
    const today = new Date(); today.setHours(0,0,0,0);
    const todays = (orders||[]).filter(o => new Date(o.created_at) >= today);
    const sales = todays.filter(o=>o.payment_status==='paid' || o.payment_method==='cod').reduce((n,o)=>n+Number(o.total||0),0);
    const metrics = document.querySelectorAll('#adminShell .metric');
    if(metrics[0]) metrics[0].textContent=todays.length;
    if(metrics[1]) metrics[1].textContent=money(sales);
    if(metrics[2]) metrics[2].textContent=(orders||[]).filter(o=>o.status==='pending').length;
    if(metrics[3]) metrics[3].textContent=(orders||[]).filter(o=>o.status==='out_for_delivery').length;
    const ot=document.querySelector('#orders tbody');
    if(ot) ot.innerHTML=orders?.length ? orders.map(o=>`<tr><td>#${esc(o.order_number||o.id.slice(0,8))}</td><td>${esc(o.customer_name)}<br><span class="muted">${esc(o.customer_phone)}</span></td><td>${esc(o.area_name||o.pin_code||'—')}<br><span class="muted">${esc(o.address_line)}</span></td><td>${money(o.total)}</td><td>${esc(o.payment_method)} / ${esc(o.payment_status)}</td><td><select data-order-status="${o.id}">${statusOptions.map(s=>`<option value="${s}" ${s===o.status?'selected':''}>${s.replaceAll('_',' ')}</option>`).join('')}</select></td></tr>`).join(''):'<tr><td colspan="6" class="muted">No orders found in database.</td></tr>';
    const pt=document.querySelector('#products tbody');
    if(pt) pt.innerHTML=products?.length ? products.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.category||'—')}</td><td>${money(p.price)}</td><td>${p.stock}</td><td>${p.is_active?'Active':'Hidden'}</td></tr>`).join(''):'<tr><td colspan="5" class="muted">No products in database yet.</td></tr>';
    const ct=document.querySelector('#customers .admin-live-list');
    if(ct) ct.innerHTML=(profiles||[]).map(p=>`<p>${esc(p.full_name||'Customer')} · ${esc(p.phone||'')} · ${esc(p.role)}</p>`).join('')||'<p>No profiles found.</p>';
    const delivery=document.querySelector('#delivery .admin-live-staff');
    if(delivery) delivery.innerHTML=staff.map(s=>`<p>${esc(s.name||s.full_name)} · ${esc(s.phone||'')} · ${s.is_available?'Available':'Unavailable'}</p>`).join('')||'<p>No delivery staff added yet.</p>';
  }
  async function checkSession() {
    const {data:{session}}=await db.auth.getSession();
    if(!session) return;
    const {data:profile,error}=await db.from('profiles').select('role,full_name').eq('id',session.user.id).single();
    if(error || profile?.role!=='admin') { await db.auth.signOut(); setMsg('This account is not an admin. Ask the project owner to grant admin role in Supabase SQL Editor.'); return; }
    loginBox.hidden=true; app.hidden=false;
    const top=document.querySelector('#adminShell .top');
    if(top && !document.getElementById('adminSignOut')) top.insertAdjacentHTML('beforeend','<button id="adminSignOut" class="btn light">Sign out</button>');
    document.getElementById('adminSignOut')?.addEventListener('click',async()=>{await db.auth.signOut();location.reload();});
    try { await loadAdmin(); } catch(e) { setMsg('Could not load dashboard: '+e.message); }
  }
  document.getElementById('adminLoginForm')?.addEventListener('submit',async e=>{
    e.preventDefault(); setMsg('Signing in…');
    const fd=new FormData(e.currentTarget);
    const {error}=await db.auth.signInWithPassword({email:fd.get('email'),password:fd.get('password')});
    if(error){setMsg(error.message);return;}
    await checkSession();
  });
  document.addEventListener('change',async e=>{
    const id=e.target?.dataset?.orderStatus; if(!id)return;
    const {error}=await db.from('orders').update({status:e.target.value,updated_at:new Date().toISOString()}).eq('id',id);
    if(error){alert('Status update failed: '+error.message);return;}
    alert('Order status updated.');
  });
  checkSession();
})();
