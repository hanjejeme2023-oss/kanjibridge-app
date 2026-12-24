// Minimal PostgREST query builder over SQL, enough for the sync client. Local tests only.
export function postgrest(run) {
  const builder=table=>{
    const q={where:[],args:[],order:[]};
    const arg=v=>'$'+q.args.push(v);
    const api={
      select(){return api;},
      order(c){q.order.push(c);return api;},
      eq(c,v){q.where.push(`${c}=${arg(v)}`);return api;},
      gte(c,v){q.where.push(`${c}>=${arg(v)}`);return api;},
      in(c,v){q.where.push(`${c} in (${v.map(arg).join(',')})`);return api;},
      limit(n){q.limit=n;return api;},
      upsert(rows,{onConflict,ignoreDuplicates}={}){q.upsert={rows,onConflict,ignoreDuplicates};return api;},
      update(values){q.update=values;return api;},
      then(done,fail){
        let sql;
        if(q.upsert){
          const columns=Object.keys(q.upsert.rows[0]),conflict=q.upsert.onConflict.split(',');
          const set=columns.filter(c=>!conflict.includes(c)).map(c=>`${c}=excluded.${c}`).join(',');
          q.args=[JSON.stringify(q.upsert.rows)];
          sql=`insert into public.${table}(${columns}) select ${columns} from jsonb_populate_recordset(null::public.${table},$1::jsonb) `+
            `on conflict(${conflict}) do ${q.upsert.ignoreDuplicates?'nothing':'update set '+set} returning *`;
        } else if(q.update){
          const set=Object.entries(q.update).map(([c,v])=>`${c}=${arg(v)}`).join(',');
          sql=`update public.${table} set ${set} where ${q.where.join(' and ')} returning *`;
        } else sql=`select * from public.${table}`+(q.where.length?` where ${q.where.join(' and ')}`:'')+
          (q.order.length?` order by ${q.order}`:'')+(q.limit?` limit ${q.limit}`:'');
        return run(sql,q.args).then(data=>({data,error:null}),error=>({data:null,error})).then(done,fail);
      },
    };
    return api;
  };
  return {from:builder};
}
