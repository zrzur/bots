import nodeTest from "node:test"; let test = nodeTest; import assert from "node:assert/strict";
import { PermissionFlagsBits as P } from "@zrzur/sdk/bot";
import { startBot, readyPacket, user, member, id, tick, BOT, OWNER, SAMI, SERVER, GENERAL, MOD_ROLE, MEMBER_ROLE } from "./fake.mjs";
import { openStore } from "../bots/tickets/store.mjs"; import { installTickets } from "../bots/tickets/tickets.mjs"; import { clean, quote } from "../bots/tickets/safe.mjs"; import { languageOf } from "../bots/tickets/texts.mjs";
import { useEmojis } from "../core/emoji.mjs";

useEmojis({}); // the tests look for ordinary emojis, also where the drawn signs are installed already
const SUP=id(22), HIGH=id(23), LOW=id(24), HELPER=id(5);
const bits=(...n)=>Number(n.reduce((a,x)=>a|P[x],0n));
const TALK=bits("ViewChannel","SendMessages","ReadMessageHistory");
let n=500;
const file = process.env.ZRZUR_OPENAPI && JSON.parse((await import("node:fs")).readFileSync(process.env.ZRZUR_OPENAPI)); // needs the API description
if (!file) { const { skip } = test; test = (name) => skip(`${name} (needs ZRZUR_OPENAPI)`, () => {}); }
async function world({botPerms=["ViewChannel","SendMessages","ReadMessageHistory","ManageChannels","ManagePermissions"],roles={},fail=()=>null}={}){
  const ready=readyPacket(); const sv=ready.servers[0];
  sv.roles={[MOD_ROLE]:{name:"Bot",owner:BOT,permissions:{a:bits(...botPerms),d:0},rank:1},[SUP]:{name:"Support",permissions:{a:0,d:0},rank:5},[LOW]:{name:"VIP",permissions:{a:bits("ViewChannel"),d:0},rank:9},...roles};
  sv.default_permissions=bits("ViewChannel","SendMessages","ReadMessageHistory");
  ready.users.push(user(HELPER)); ready.members.push(member(HELPER,{roles:[SUP]}));
  ready.members.find(m=>m._id.user===SAMI).roles=[LOW];
  const ch=new Map(ready.channels.map(c=>[c._id,c])); let bot; const err=(type,status=403)=>Response.json({type},{status});
  const h=(f)=>(c)=>{const x=fail(c);return x?err(x):f(c)};
  const key=(c)=>c.path.split("/")[2];
  const put=(f)=>h(c=>{const x=ch.get(key(c));if(!x)return err("NotFound",404);f(x,c,{a:c.body.permissions.allow,d:c.body.permissions.deny});return structuredClone(x)});
  const msgs=[];
  const routes={
   "POST /servers/{server}/channels":h(c=>{const x={channel_type:"TextChannel",_id:id(++n),server:SERVER,name:c.body.name,description:c.body.description};ch.set(x._id,x);return structuredClone(x)}),
   "GET /channels/{target}":c=>ch.has(key(c))?structuredClone(ch.get(key(c))):err("NotFound",404),
   "DELETE /channels/{target}":h(c=>{ch.delete(key(c));return new Response(null,{status:204})}),
   "PUT /channels/{target}/permissions/default":put((x,c,p)=>{x.default_permissions=p}),
   "PUT /channels/{target}/permissions/{role_id}":put((x,c,p)=>{const k=c.path.split("/")[4];if(k==="default")x.default_permissions=p;else (x.role_permissions??={})[k]=p}),
   "PUT /channels/{target}/permissions/members/{member}":put((x,c,p)=>{(x.member_permissions??={})[c.path.split("/")[5]]=p}),
   "POST /channels/{target}/messages":h(c=>{const m={_id:id(++n),channel:key(c),author:BOT,...c.body};msgs.push({...m,snapshot:structuredClone(ch.get(key(c)))});return m}),
   "GET /servers/{target}/members/{member}":h((c)=>member(c.path.split("/")[4],{roles:c.path.endsWith(BOT)?[MOD_ROLE]:[]})),
  };
  // tolerate other parameter names
  const doc=file;
  const norm=s=>s.replace(/\{[^}]+\}/g,"{}"); const fixed={};
  for(const [k,v] of Object.entries(routes)){const [m,p]=k.split(" ");const t=Object.keys(doc.paths).find(q=>norm(q)===norm(p)&&doc.paths[q][m.toLowerCase()]);assert.ok(t,k);fixed[`${m} ${t}`]=v}
  bot=await startBot({routes:fixed,ready,options:{intents:["Guilds"]}});
  const store=openStore(":memory:"); const stop=installTickets(bot.client,store);
  const fire=async(who,raw,{channel=GENERAL,perms=0,locale="en",server=SERVER}={})=>{
    const from=bot.fetch.calls.length; const mem=who===HELPER?[SUP]:who===SAMI?[LOW]:[];
    const all=(1n<<52n)-1n; const up=who===OWNER?all:BigInt(perms);
    bot.push({type:"InteractionCreate",interaction:{_id:id(++n),token:"tok",application_id:BOT,version:1,channel_id:channel,server_id:server??undefined,user:user(who),member:server?member(who,{roles:mem}):undefined,locale,user_permissions:Number(up),user_permissions_string:String(up),...raw}});
    await tick(40);
    const calls=bot.fetch.calls.slice(from); const cb=calls.find(c=>c.path.endsWith("/callback"));
    const edits=calls.filter(c=>c.method==="PATCH"&&c.path.includes("/interactions/")).map(c=>c.body);
    return {calls,cb:cb?.body,edit:edits.at(-1),text:edits.at(-1)?.content??cb?.body?.data?.content??JSON.stringify(cb?.body?.data)};
  };
  const cmd=(name,options=[],resolved)=>({type:"Command",command:{id:id(301),name,type:"ChatInput",options,resolved}});
  const btn=(cid,eph)=>({type:"Component",message_id:id(400),message_ephemeral:eph,component:{custom_id:cid,component_type:"Button"}});
  const form=(s,d)=>({type:"ModalSubmit",modal:{custom_id:"ticket:form",fields:[{custom_id:"subject",value:s},{custom_id:"details",value:d}]}});
  const setup=(who=OWNER,role=SUP)=>fire(who,cmd("ticket-settings",[{name:"setup",type:"SubCommand",options:[{name:"channel",type:"Channel",value:GENERAL},{name:"role",type:"Role",value:role},{name:"language",type:"String",value:"de"}]}],{channels:{[GENERAL]:ch.get(GENERAL)},roles:{[role]:{_id:role,...sv.roles[role]}}}));
  const sub=(c,s)=>cmd(c,[{name:s,type:"SubCommand",options:[]}]);
  const end=()=>{stop();bot.client.destroy()};
  return {bot,ch,msgs,store,fire,cmd,btn,form,setup,sub,end};
}
const DET="<@"+SAMI+"> @everyone please\nhelp me [a](http://x)";
test("whole life of a ticket",async()=>{
  const w=await world(); let r=await w.fire(SAMI,w.btn("ticket:open")); assert.match(r.text,/not set up/);
  r=await w.setup(SAMI); assert.match(r.text,/Manage Server/); assert.ok(r.cb.data.ephemeral);
  r=await w.setup(); assert.match(r.text,/^Done/,JSON.stringify(r)); assert.match(JSON.stringify(w.msgs[0].components),/Brauchst du Hilfe/);
  r=await w.fire(SAMI,w.btn("ticket:open"),{locale:"fr"}); assert.equal(r.cb.type,"Modal");
  r=await w.fire(SAMI,w.form("Login",DET)); assert.match(r.text,/ticket is open/,JSON.stringify(r.calls));
  const t=w.store.ofPerson(SAMI)[0]; const m=w.msgs.at(-1); const s=m.snapshot; 
  assert.equal(m.channel,t.channel_id); // private before the text
  assert.equal(s.default_permissions.d,bits("ViewChannel")); assert.equal(s.role_permissions[LOW].d,bits("ViewChannel")); assert.equal(s.role_permissions[SUP].a,TALK); assert.equal(s.member_permissions[SAMI].a,TALK); assert.ok(s.member_permissions[BOT]);
  assert.ok(!JSON.stringify(m.components).includes("@everyone")); assert.ok(!JSON.stringify(m.components).includes(`> <@${SAMI}>`));
  r=await w.fire(SAMI,w.btn("ticket:open")); assert.match(r.text,/already have/);
  const at={channel:t.channel_id}; const b=(x)=>w.btn(`ticket:${x}:${t.number}`);
  r=await w.fire(SAMI,b("claim"),at); assert.match(r.text,/Only the support/);
  r=await w.fire(HELPER,b("claim"),at); assert.match(r.text,/kümmert sich/); assert.ok(!r.cb.data.ephemeral);
  r=await w.fire(HELPER,b("claim"),at); assert.match(r.text,/abgegeben/); r=await w.fire(HELPER,b("claim"),at); assert.match(r.text,/kümmert sich/); // given back, and taken again
  r=await w.fire(SAMI,b("add"),at); assert.match(r.text,/Only the support/); r=await w.fire(HELPER,b("add"),at); assert.match(r.text,/Who else/);
  const pick=(who,v)=>w.fire(who,{type:"Component",message_id:id(400),component:{custom_id:`ticket:add-yes:${t.number}`,component_type:"UserSelect",values:[v]}},at);
  r=await pick(SAMI,OWNER); assert.match(r.text,/Only the support/); r=await pick(HELPER,OWNER); assert.match(r.text,/Added/); assert.equal(w.ch.get(t.channel_id).member_permissions[OWNER].a,TALK);
  r=await w.fire(id(6),b("close"),at); assert.match(r.text,/Only the person/);
  r=await w.fire(id(6),b("close-yes"),at); assert.match(r.text,/Only the person/);
  r=await w.fire(HELPER,b("delete-yes"),at); assert.match(r.text,/Close the ticket first/);
  r=await w.fire(SAMI,w.sub("ticket","close"),at); assert.match(r.text,/Close this ticket/);
  r=await w.fire(SAMI,b("close-yes"),at); assert.equal(r.cb.type,"DeferredUpdate"); assert.match(r.text,/is closed/);
  assert.equal(w.ch.get(t.channel_id).member_permissions[SAMI].d,bits("SendMessages"));
  r=await w.fire(SAMI,b("reopen"),at); assert.match(r.text,/Only the support/);
  r=await w.fire(HELPER,b("reopen"),at); assert.match(r.text,/is open/); assert.equal(w.ch.get(t.channel_id).member_permissions[SAMI].a,TALK);
  await w.fire(HELPER,b("close-yes"),at); r=await w.fire(HELPER,b("delete"),at); assert.match(r.text,/undone/);
  r=await w.fire(HELPER,w.btn("ticket:delete-yes:999"),at); assert.match(r.text,/no ticket/);
  r=await w.fire(HELPER,b("delete-yes"),at); assert.ok(!w.ch.has(t.channel_id)); assert.equal(w.store.ofPerson(SAMI).length,0);
  w.end();
});
test("two forms at once make one ticket",async()=>{const w=await world();await w.setup();await Promise.all([w.fire(SAMI,w.form("One","ten letters long")),w.fire(SAMI,w.form("Two","ten letters long"))]);assert.equal(w.store.ofPerson(SAMI).length,1);assert.equal(w.bot.fetch.calls.filter(c=>c.method==="POST"&&c.path===`/servers/${SERVER}/channels`).length,1);w.end()});
test("a failed override leaves nothing behind and no text",async()=>{const w=await world({fail:c=>c.path.endsWith("/permissions/default")?"MissingPermission":null});await w.setup();const before=w.ch.size;const r=await w.fire(SAMI,w.form("One","ten letters long"));assert.match(r.text,/went wrong/);assert.equal(w.ch.size,before);assert.equal(w.store.ofPerson(SAMI).length,0);assert.equal(w.msgs.length,1);w.end()});
test("a role above support that sees everything is refused",async()=>{const w=await world({roles:{[HIGH]:{name:"Old",permissions:{a:bits("ViewChannel"),d:0},rank:3}}});const r=await w.setup();assert.match(r.text,/could read every ticket/);assert.ok(r.text.includes(HIGH));w.end()});
test("missing permission is named",async()=>{const w=await world({botPerms:["ManageChannels"]});const r=await w.setup();assert.match(r.text,/Manage permissions/);w.end()});
test("daily limit, data deletion, DMs, help, show",async()=>{const w=await world();await w.setup();
 for(let k=0;k<3;k++){await w.fire(SAMI,w.form("One","ten letters long"));const t=w.store.openOf(SERVER,SAMI);assert.ok(t);await w.fire(SAMI,w.btn(`ticket:close-yes:${t.number}`),{channel:t.channel_id})}
 let r=await w.fire(SAMI,w.btn("ticket:open"));assert.match(r.text,/3 tickets/);
 r=await w.fire(OWNER,w.sub("ticket-settings","show"));assert.match(r.text,/Closed: 3/);assert.match(r.text,/✅/);
 r=await w.fire(SAMI,w.cmd("my-data"));assert.match(r.text,/opened: 3/);
 r=await w.fire(SAMI,w.btn("data:delete"));assert.match(r.text,/deleted/);assert.equal(w.store.ofPerson(SAMI).length,0);
 r=await w.fire(SAMI,w.sub("ticket","open"),{server:null,channel:id(30)});assert.match(r.text,/only in a server/);
 r=await w.fire(SAMI,w.cmd("help"),{server:null,channel:id(30),locale:"ar"});assert.match(r.text,/مساعدة/);
 r=await w.fire(OWNER,w.cmd("help"));assert.match(r.text,/managers/);w.end()});
test("kicked: everything about the server is forgotten",async()=>{const w=await world();await w.setup();await w.fire(SAMI,w.form("One","ten letters long"));w.bot.push({type:"ServerMemberLeave",id:SERVER,user:BOT,reason:"Kick"});await tick();assert.equal(w.store.guildIds().length,0);w.end()});
test("store keeps the one-open rule; text helpers",()=>{const s=openStore(":memory:");s.saveSettings({guildId:"g",panelChannelId:"c",panelMessageId:"m",supportRoleId:"r",language:"en",keepDays:1});s.reserve("g","u","a");assert.throws(()=>s.reserve("g","u","b"));
 assert.equal(languageOf("de-AT"),"de");assert.equal(languageOf("zh-CN"),"zh-Hans");assert.equal(languageOf(undefined),"en");assert.equal(languageOf("constructor"),"en");
 assert.ok(Array.from(quote(clean("a\n".repeat(500)),1400)).length<=1400)});

test("another bot's role above support is denied on the ticket, not refused",async()=>{const w=await world({roles:{[HIGH]:{name:"OtherBot",owner:id(7),permissions:{a:bits("ViewChannel"),d:0},rank:3}}});let r=await w.setup();assert.match(r.text,/^Done/);r=await w.fire(SAMI,w.form("One","ten letters long"));assert.match(r.text,/is open/);assert.equal(w.msgs.at(-1).snapshot.role_permissions[HIGH].d,bits("ViewChannel"));w.end()});
test("closed tickets go away after their time; leftovers and lost servers at start",async()=>{const w=await world();await w.setup();await w.fire(SAMI,w.form("One","ten letters long"));const t=w.store.ofPerson(SAMI)[0];await w.fire(SAMI,w.btn(`ticket:close-yes:${t.number}`),{channel:t.channel_id});
 const real=Date.now;Date.now=()=>real()+15*864e5;const s2=installTickets(w.bot.client,w.store);w.bot.client.emit("clientReady",w.bot.client);await tick(80);Date.now=real;assert.ok(!w.ch.has(t.channel_id));assert.equal(w.store.ofPerson(SAMI).length,0);
 clearInterval(0);w.bot.client.destroy();s2();});
