import { db } from "@/integrations/untypedClient";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useEarlyProgress } from "./useEarlyProgress";
import { toast } from "sonner";

export type EarlyAchievement={id:string;key:string;name:string;description:string;icon:string;requirement_type:string;requirement_value:number;reward_xp:number;reward_coins:number;progress:number;completed:boolean;};

export function useEarlyAchievements(){
 const {summary,rows}=useEarlyProgress(); const [items,setItems]=useState<EarlyAchievement[]>([]); const [loading,setLoading]=useState(true);
 const evaluate=useCallback(async()=>{
   setLoading(true);
   try {
     const { data: { user }, error: authError } = await supabase.auth.getUser();
     if (authError) throw authError;
     if (!user) { setItems([]); return; }

     const [{data:defs,error:dErr},{data:mine,error:mErr}]=await Promise.all([
       db.from("early_achievements").select("*").eq("active",true),
       db.from("early_user_achievements").select("*").eq("user_id",user.id)
     ]);
     if (dErr) throw dErr;
     if (mErr) throw mErr;

     const xp=rows.reduce((n,r)=>n+r.xp_earned,0);
     // Keep achievement progress aligned with the canonical skill taxonomy
     // and the server-side eligibility checks in complete_early_activity.
     const attemptsFor=(skills:string[])=>rows
       .filter(r=>skills.includes(r.skill))
       .reduce((n,r)=>n+r.attempts,0);
     const values:Record<string,number>={
       completions:summary.completions,
       math_attempts:attemptsFor(["number sense","shapes","patterns"]),
       reading_attempts:attemptsFor(["vocabulary","phonics"]),
       science_attempts:attemptsFor(["animals"]),
       coding_attempts:attemptsFor(["sequencing"]),
       accuracy_80:summary.attempts>=10&&summary.accuracy>=80?10:summary.attempts,
       xp_earned:xp
     };
     const next=(defs??[]).map((d:any)=>{
       const current=values[d.requirement_type]??0; const old=(mine??[]).find((x:any)=>x.achievement_id===d.id);
       return {...d,progress:Math.min(current,d.requirement_value),completed:old?.completed||current>=d.requirement_value};
     });
     setItems(next);
     for(const d of defs??[]){
       const current=values[d.requirement_type]??0; const old=(mine??[]).find((x:any)=>x.achievement_id===d.id);
       if(current>=d.requirement_value && !old?.completed){
         const {data:claim,error:claimError}=await (supabase as any).rpc("claim_early_achievement",{p_achievement_key:d.key});
         if(claimError || claim?.success !== true) continue;
         toast.success(`${d.icon} ${d.name} unlocked!`,{description:`${d.description} +${d.reward_xp} XP`});
       }
     }
   } catch (error) {
     console.error("Early achievements load failed:", error);
   } finally {
     setLoading(false);
   }
 },[rows,summary]);
 useEffect(()=>{void evaluate()},[evaluate]);
 const completed=useMemo(()=>items.filter(x=>x.completed),[items]);
 return {items,completed,loading,reload:evaluate};
}
