import Template from "../../models/Template.js";
import { requirePermission } from "../middleware.js";
import { createRouter } from "../router.js";

const router = createRouter();
const invalid = message => Object.assign(new Error(message), {status:400});

// Only editable fields are accepted; usage counters are maintained server-side.
export function templatePayload(body, partial = false) {
  const data = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalid("Invalid template");
  if (!partial || body.type !== undefined) {
    if (!["birthday","wedding"].includes(body.type)) throw invalid("Choose a valid event type");
    data.type=body.type;
  }
  if (!partial || body.category !== undefined) {
    const category=body.category ?? "formal";
    if (!["formal","poetic","short"].includes(category)) throw invalid("Choose a valid template category");
    data.category=category;
  }
  const content=body.content ?? body.text;
  if (!partial || content !== undefined) {
    if (typeof content !== "string" || !content.trim() || content.length > 12000) throw invalid("Message content must contain 1–12000 characters");
    data.content=content.trim();
  }
  if (!Object.keys(data).length) throw invalid("No editable fields supplied");
  return data;
}
router.get("/templates",requirePermission("canManageTemplates"),async (_req,res)=>{
  res.json(await Template.find().sort({type:1,category:1}).lean());
});
router.post("/templates",requirePermission("canManageTemplates"),async(req,res)=>{
  res.json(await Template.create(templatePayload(req.body)));
});
router.put("/templates/:id",requirePermission("canManageTemplates"),async(req,res)=>{
  const row=await Template.findByIdAndUpdate(req.params.id,{$set:templatePayload(req.body,true)},{new:true,runValidators:true});
  if(!row)return res.status(404).json({error:"Template not found"});
  res.json(row);
});
router.delete("/templates/:id",requirePermission("canManageTemplates"),async(req,res)=>{
  const row=await Template.findByIdAndDelete(req.params.id);
  if(!row)return res.status(404).json({error:"Template not found"});
  res.json({success:true});
});
export default router;
