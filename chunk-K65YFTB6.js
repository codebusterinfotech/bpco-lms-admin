async function o(r,i,t){return r.isManagerOnly?(await t.enrolCoursesAll()).map(e=>({id:e.course_id,title:e.title})):i.listAll()}export{o as a};
