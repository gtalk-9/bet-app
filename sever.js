const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const { createClient } = require("@supabase/supabase-js");

const app = express();
app.use(cors());
app.use(express.json());

const SECRET = "CHANGE_THIS_NOW";

// 👉 create FREE project on Supabase
const supabase = createClient(
 "YOUR_SUPABASE_URL",
 "YOUR_SUPABASE_ANON_KEY"
);

//////////////////////////////////////////////////////
// REGISTER
//////////////////////////////////////////////////////

app.post("/register", async (req,res)=>{

 const hash = await bcrypt.hash(req.body.password,10);

 const { data, error } = await supabase
   .from("users")
   .insert([{ 
      username:req.body.username,
      password:hash
   }])
   .select();

 if(error) return res.send(error.message);

 // welcome bonus ledger
 await supabase.from("ledger").insert([{
   user_id:data[0].id,
   amount:1000,
   type:"bonus"
 }]);

 res.send("registered");
});

//////////////////////////////////////////////////////
// LOGIN
//////////////////////////////////////////////////////

app.post("/login", async(req,res)=>{

 const { data:user } = await supabase
   .from("users")
   .select("*")
   .eq("username",req.body.username)
   .single();

 if(!user) return res.send("invalid");

 const ok = await bcrypt.compare(
   req.body.password,
   user.password
 );

 if(!ok) return res.send("invalid");

 const token = jwt.sign(
   {id:user.id},
   SECRET
 );

 res.send({token});
});

//////////////////////////////////////////////////////
// AUTH
//////////////////////////////////////////////////////

function auth(req,res,next){

 const token = req.headers.authorization;
 if(!token) return res.sendStatus(401);

 try{
   req.user = jwt.verify(token,SECRET);
   next();
 }catch{
   res.sendStatus(403);
 }
}

//////////////////////////////////////////////////////
// WALLET BALANCE
//////////////////////////////////////////////////////

app.get("/wallet", auth, async(req,res)=>{

 const { data } = await supabase
   .from("ledger")
   .select("amount");

 const balance = data
   .filter(t=>t.user_id===req.user.id)
   .reduce((a,b)=>a+b.amount,0);

 res.send({balance});
});

//////////////////////////////////////////////////////
// PLACE BET
//////////////////////////////////////////////////////

app.post("/bet", auth, async(req,res)=>{

 const amount = req.body.amount;
 const odds = req.body.odds;

 // deduct
 await supabase.from("ledger").insert([{
   user_id:req.user.id,
   amount:-amount,
   type:"bet"
 }]);

 const win = Math.random()>0.5;

 if(win){
   await supabase.from("ledger").insert([{
     user_id:req.user.id,
     amount:amount*odds,
     type:"win"
   }]);
 }

 res.send({result: win ? "won":"lost"});
});

//////////////////////////////////////////////////////

app.listen(3000,()=>console.log("SERVER LIVE"));