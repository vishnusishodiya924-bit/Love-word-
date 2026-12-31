const express=require('express'),http=require('http'),{Server}=require('socket.io'),path=require('path');
const app=express(),srv=http.createServer(app),io=new Server(srv,{maxHttpBufferSize:1e4});
app.get('/',(q,r)=>r.sendFile(path.join(__dirname,'index.html')));
const rooms=new Map(),ROLES=['p1','p2','p3','p4'];
io.on('connection',s=>{
  let code,role,R;
  s.on('join',(d,ack)=>{
    if(typeof ack!=='function'||!d||!/^[a-z0-9]{8,32}$/.test(d.room))return;
    code=d.room; R=rooms.get(code)||{p:{},chat:[],seats:[null,null]}; rooms.set(code,R);
    const want=ROLES.includes(d.role)?d.role:'p1';
    const name=String(d.look&&d.look.name||'').trim().slice(0,14)||'Friend'; d.look={...d.look,name};
    role=ROLES.find(r=>R.p[r]&&R.p[r].pid===d.pid) || [want,...ROLES].find(r=>!R.p[r]);
    if(!role)return ack({error:'This room is full (4 players).'});
    R.p[role]={id:s.id,pid:d.pid,look:d.look}; s.join(code);
    const others={}; for(const r in R.p) if(r!==role) others[r]=R.p[r].look;
    ack({role,others,chat:R.chat,seats:R.seats});
    s.to(code).emit('peer',{role,on:true,look:d.look});
  });
  const mine=()=>R&&R.p[role]&&R.p[role].id===s.id;
  s.on('s',d=>mine()&&s.to(code).volatile.emit('s',{role,d}));
  s.on('chat',t=>{ if(!mine()||typeof t!=='string'||!t.trim())return;
    const m={role,t:t.slice(0,200)}; R.chat=[...R.chat,m].slice(-50); io.to(code).emit('chat',m); });
  s.on('act',d=>mine()&&io.to(code).emit('act',{...d,from:role}));
  const free=()=>{R.seats=R.seats.map(x=>x===role?null:x)};
  s.on('bike',()=>{ if(!mine())return;
    if(R.seats.includes(role))free(); else { const i=R.seats.indexOf(null); if(i>=0)R.seats[i]=role; }
    io.to(code).emit('seats',R.seats); });
  s.on('disconnect',()=>{ if(!mine())return; free(); delete R.p[role];
    io.to(code).emit('seats',R.seats); io.to(code).emit('peer',{role,on:false});
    setTimeout(()=>{ if(!Object.keys(R.p).length&&rooms.get(code)===R)rooms.delete(code) },36e5); });
});
srv.listen(process.env.PORT||3000,()=>console.log('Love world running'));
