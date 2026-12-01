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
  const ask = (label, fallback='') => {
    const value = window.prompt(label, fallback);
    return value === null ? null : value.trim();
  };
  async function loadAdmin() {
    const [or,pr,cr,sr] = await Promise.all([
      db.from('orders').select('*').order('created_at',{ascending:false}).limit(100),
      db.from('products').select('*').order('created_at',{ascending:false}).limit(100),
      db.from('profiles').select('id,full_name,phone,role,created_at').order('created_at',{ascending:false}).limit(100),
      db.from('delivery_staff').select('*').order('created_at',{ascending:false})
    ]);
    for (const r of [or,pr,cr,sr]) if (r.error) throw r.error;
    const orders=or.data||[], products=pr.data||[], profiles=cr.data||[];
    staff=sr.data||[];
    const today=new Date(); today.setHours(0,0,0,0);
    const todays=orders.filter(o=>new Date(o.created_at)>=today);
    const sales=todays.filter(o=>o.payment_status==='paid').reduce((n,o)=>n+Number(o.total||0),0);
    const metrics=document.querySelectorAll('#adminShell .metric');
    if(metrics[0])metrics[0].textContent=todays.length;
    if(metrics[1])metrics[1].textContent=money(sales);
    if(metrics[2])metrics[2].textContent=orders.filter(o=>o.status==='pending').length;
    if(metrics[3])metrics[3].textContent=orders.filter(o=>o.status==='out_for_delivery').length;
    const ot=document.querySelector('#orders tbody');
    if(ot)ot.innerHTML=orders.length?orders.map(o=>`<tr><td>#${esc(o.order_number||o.id.slice(0,8))}</td><td>${esc(o.customer_name)}<br><span class="muted">${esc(o.customer_phone)}</span></td><td>${esc(o.area_name||o.pin_code||'—')}<br><span class="muted">${esc(o.address_line)}</span></td><td>${money(o.total)}</td><td>${esc(o.payment_method)} / ${esc(o.payment_status)}</td><td><select data-order-status="${o.id}">${statusOptions.map(s=>`<option value="${s}" ${s===o.status?'selected':''}>${s.replaceAll('_',' ')}</option>`).join('')}</select><select data-order-staff="${o.id}" aria-label="Assign delivery person"><option value="">Unassigned</option>${staff.map(s=>`<option value="${s.id}" ${s.id===o.delivery_staff_id?'selected':''}>${esc(s.name)}</option>`).join('')}</select></td></tr>`).join(''):'<tr><td colspan="6" class="muted">No orders found in database.</td></tr>';
    const pt=document.querySelector('#products tbody');
    if(pt)pt.innerHTML=products.length?products.map(p=>`<tr><td>${esc(p.name)}</td><td>${esc(p.category||'—')}</td><td>${money(p.price)}</td><td>${p.stock}</td><td>${p.is_active?'Active':'Hidden'}</td></tr>`).join(''):'<tr><td colspan="5" class="muted">No products in database yet.</td></tr>';
    const ct=document.querySelector('#customers .admin-live-list');
    if(ct)ct.innerHTML=profiles.map(p=>`<p>${esc(p.full_name||'Customer')} · ${esc(p.phone||'')} · ${esc(p.role)}</p>`).join('')||'<p>No profiles found.</p>';
    const delivery=document.querySelector('#delivery .admin-live-staff');
    if(delivery)delivery.innerHTML=staff.map(s=>`<p>${esc(s.name)} · ${esc(s.phone||'')} · ${s.is_available?'Available':'Unavailable'}</p>`).join('')||'<p>No delivery staff added yet.</p>';
  }
  async function checkSession() {
    const {data:{session}}=await db.auth.getSession();
    if(!session)return;
    const {data:profile,error}=await db.from('profiles').select('role,full_name').eq('id',session.user.id).single();
    if(error||profile?.role!=='admin'){await db.auth.signOut();setMsg('This account is not an admin. Grant admin role in Supabase SQL Editor first.');return;}
    loginBox.hidden=true;app.hidden=false;
    const top=document.querySelector('#adminShell .top');
    if(top&&!document.getElementById('adminSignOut'))top.insertAdjacentHTML('beforeend','<button id="adminSignOut" class="btn light">Sign out</button>');
    document.getElementById('adminSignOut')?.addEventListener('click',async()=>{await db.auth.signOut();location.reload();});
    try{await loadAdmin();}catch(e){setMsg('Dashboard load failed: '+e.message);}
  }
  document.getElementById('adminLoginForm')?.addEventListener('submit',async e=>{
    e.preventDefault();setMsg('Signing in…');
    const fd=new FormData(e.currentTarget);
    const {error}=await db.auth.signInWithPassword({email:fd.get('email'),password:fd.get('password')});
    if(error){setMsg(error.message);return;} await checkSession();
  });
  document.addEventListener('change',async e=>{
    const statusId=e.target?.dataset?.orderStatus;
    const staffId=e.target?.dataset?.orderStaff;
    if(!statusId&&!staffId)return;
    const patch={updated_at:new Date().toISOString()};
    if(statusId)patch.status=e.target.value;
    if(staffId){patch.delivery_staff_id=e.target.value||null;if(e.target.value)patch.status='assigned';}
    const {error}=await db.from('orders').update(patch).eq('id',statusId||staffId);
    if(error){alert('Update failed: '+error.message);return;}
    await loadAdmin();
  });
  document.querySelector('#products .section-head .btn')?.addEventListener('click',async()=>{
    const name=ask('Product name');if(!name)return;
    const price=Number(ask('Price in ₹','0'));const stock=Number(ask('Stock quantity','0'));
    if(!Number.isFinite(price)||price<0||!Number.isInteger(stock)||stock<0){alert('Enter a valid price and whole-number stock.');return;}
    const category=ask('Category','Grocery');if(category===null)return;
    const {error}=await db.from('products').insert({name,price,stock,category,is_active:true});
    if(error){alert(error.message);return;}await loadAdmin();
  });
  document.querySelector('#delivery .section-head .btn')?.addEventListener('click',async()=>{
    const name=ask('Delivery person name');if(!name)return;
    const phone=ask('Phone number (optional)','');if(phone===null)return;
    const {error}=await db.from('delivery_staff').insert({name,phone,is_available:true});
    if(error){alert(error.message);return;}await loadAdmin();
  });
  document.querySelector('#orders .section-head .btn')?.addEventListener('click',loadAdmin);
  checkSession();
})();