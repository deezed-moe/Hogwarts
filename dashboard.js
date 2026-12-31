exports.handler = async event => {
  const reply=(status,body)=>({statusCode:status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(body)});
  if (event.httpMethod!=='POST') return reply(405,{ok:false,error:'Kaedah tidak dibenarkan.'});
  try {
    const request=JSON.parse(event.body || '{}');
    if (!['load','save'].includes(request.action)) return reply(400,{ok:false,error:'Tindakan tidak sah.'});
    const url=process.env.RUMAH_APPS_SCRIPT_URL, token=process.env.RUMAH_SHARED_TOKEN;
    if (!url || !token) return reply(503,{ok:false,error:'Tetapan Apps Script di Netlify belum lengkap.'});
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:request.action,state:request.state,version:request.version,archive:request.archive,token})});
    const result=await response.json();
    return reply(result.ok ? 200 : 409,result);
  } catch (_) { return reply(502,{ok:false,error:'Apps Script tidak dapat dihubungi. Semak URL /exec dan deployment.'}); }
};
