(() => {
  'use strict';
  function clinicalRules(rule, scheme, program) {
    const source = scheme?.url || program.url;
    const foundations = rule.groups.filter(g=>['gfh','gfn'].includes(g.id));
    const defined = (id,name,credits,fields={}) => ({id,name,credits,section:'core',required:[],options:[],prefixes:[],source,...fields});
    const doctorCourses = ['MED1100','MED2100','MED3100','MED4100','MED4110','MED4120','MED3200','MED4200'];
    return {...rule, isClinical:true, totalCredits:scheme?.totalCredits??null, source, groups:[
      defined('clinical-chinese','大学中文',3,{required:['CHI1000']}),
      defined('clinical-english','医学英语',12,{required:['ENG1001M','ENG1002M','ENG2001M','ENG2002M']}),
      defined('clinical-it','资讯科技',1,{required:['ITE1000']}),
      defined('clinical-pe','体育与健康',2,{required:['PED1001','PED1002']}),
      ...foundations,defined('gea','GEA · 中华文化传承',3,{section:'ge',required:['GEA2000']}),
      defined('clinical-med-ge','GEB、GEC、GED · 指定医学课程',9,{
        section:'ge',required:doctorCourses,options:['MED1200','MED2200'],
        note:'临床方案列出六门生物伦理、两门沟通技巧和《医生与病人》。该课在专业方案中为 MED1200，通识规定列为 MED2200，适用代码请以教务处认定为准。'
      })
    ],note:'六年制临床医学的专业课程为 222 学分，大学核心为 36 学分，其中部分指定医学课程同时满足通识。请按个人方案核对总学分与核心课程认定。'};
  }
  function forProfile(rule, program, profile) {
    if (!program || !rule?.groups) return {...rule,totalCredits:null,groups:[]};
    const schemes=program.cohorts?.[profile.year]||[];
    const scheme=schemes.find(s=>s.url===profile.majorScheme)||(schemes.length===1?schemes[0]:null);
    if (program.name==='临床医学') return clinicalRules(rule,scheme,program);
    if (/双主修课程|合作课程/.test(program.school)) {
      const source=scheme?.url||program.url, technology=rule.jointCoreVersions?.[source];
      const groups=[];
      if(technology){
        const fourth=program.name.includes('（经管学院）')?['ENG2002B']:program.name.includes('（理工学院）')?['ENG2002S']:['ENG2002B','ENG2002H','ENG2002S'];
        groups.push(...rule.groups.filter(g=>g.section==='ge'||['chinese','en1','pe','pe1','pe2'].includes(g.id)),
          {id:'en-joint',name:'大学英语 · 专业沟通',credits:3,options:fourth,source,note:'跨校修读替代科目以院系认定为准。'},
          {id:'joint-it',name:technology==='DAI1000'?'人工智能与数字素养':'资讯科技',credits:1,required:[technology],source});
      }
      return {...rule,source,groups,totalCredits:scheme?.totalCredits??null,
        note:(technology?'本方案列出 36 学分大学核心，已按其资讯科技或数字素养要求区分。':'请在主修页核对本方案的大学核心与专业要求。')+
          (scheme?.plannedCredits?'修课推介合计 '+scheme.plannedCredits+' 学分；毕业总学分请按适用学则核对。':'毕业总学分请按专属方案和适用学则核对。')};
    }
    const schools={'经管学院':'sme','人文社科学院':'hss','理工学院':'sse','人工智能学院':'sse','数据科学学院':'sse','医学院':'sse','音乐学院':'music'};
    const english=program.school==='人文社科学院' && ['英语','翻译'].includes(program.name)?'language':schools[program.school]||'unknownEnglish';
    const conditions=new Set([english]);
    if (english!=='language' && english!=='music') conditions.add('standard');
    return {...rule,groups:rule.groups.filter(g=>!g.appliesTo||conditions.has(g.appliesTo))};
  }
  window.CampusRules={forProfile};
})();
