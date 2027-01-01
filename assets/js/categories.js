export function categoryTree(rows) {
 const active=rows.filter(x=>x.active);
 const roots=active.filter(x=>!x.parent_id).sort((a,b)=>a.sort_order-b.sort_order);
 return roots.map(root=>({...root,children:active.filter(x=>x.parent_id===root.id).sort((a,b)=>a.sort_order-b.sort_order)}));
}
export function categoryLink(row){return '/?category='+encodeURIComponent(row.slug)}
export async function readCategories(client){
 const {data,error}=await client.from('categories').select('*').order('sort_order').order('title');
 if(error) throw error; return data||[];
}
