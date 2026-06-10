// Shared teacher front-end API wrapper and render helpers
(function(window){
  const API = {
    get: async (path)=>{
      const token = localStorage.getItem('token');
      const headers = token?{ 'Authorization': 'Bearer '+token }:{ };
      const res = await fetch('/api'+path, { headers, credentials: 'include' });
      if (!res.ok) throw res;
      return res.json();
    },
    post: async (path, body)=>{
      const token = localStorage.getItem('token');
      const headers = { 'Content-Type':'application/json' };
      if (token) headers['Authorization'] = 'Bearer '+token;
      const res = await fetch('/api'+path, { method:'POST', headers, body: JSON.stringify(body), credentials:'include' });
      if (!res.ok) throw res;
      return res.json();
    },
    put: async (path, body)=>{
      const token = localStorage.getItem('token');
      const headers = { 'Content-Type':'application/json' };
      if (token) headers['Authorization'] = 'Bearer '+token;
      const res = await fetch('/api'+path, { method:'PUT', headers, body: JSON.stringify(body), credentials:'include' });
      if (!res.ok) throw res;
      return res.json();
    },
    del: async (path)=>{
      const token = localStorage.getItem('token');
      const headers = token?{ 'Authorization': 'Bearer '+token }:{};
      const res = await fetch('/api'+path, { method:'DELETE', headers, credentials:'include' });
      if (!res.ok) throw res;
      return res.json();
    }
  };

  // Exposed methods
  window.TeacherAPI = {
    getClasses: ()=>API.get('/classes'),
    getClassStudents: (classId)=>API.get(`/classes/${classId}/students`),
    getMyAssignments: ()=>API.get('/assignments/me'),
    getAssignmentsForClass: (classId)=>API.get(`/assignments/class/${classId}`),
    createAssignment: (classId, data)=>API.post(`/assignments/class/${classId}`, data),
    updateAssignment: (id, data)=>API.put(`/assignments/${id}`, data),
    deleteAssignment: (id)=>API.del(`/assignments/${id}`),
    getAttendanceDates: (classId)=>API.get(`/attendance/class/${classId}/dates`),
    getAttendanceForClassDate: (classId, date)=>API.get(`/attendance/class/${classId}/date/${date}`),
    markAttendance: (classId, data)=>API.post(`/attendance/class/${classId}`, data),
    getExams: ()=>API.get('/results/exams'),
    getExamResults: (examId)=>API.get(`/results/exam/${examId}`),
    submitResults: (examId, data)=>API.post(`/results/exam/${examId}`, data),
    getStudents: ()=>API.get('/students'),
    getClassesRaw: ()=>API.get('/classes')
  };

  // Utilities for rendering tables
  window.Render = {
    tableFromObjects: function(columns, rows){
      const table = document.createElement('table');
      table.className = 'table table-sm table-hover';
      const thead = document.createElement('thead');
      let ths = '<tr>' + columns.map(c=>`<th>${c.label}</th>`).join('') + '</tr>';
      thead.innerHTML = ths;
      table.appendChild(thead);
      const tbody = document.createElement('tbody');
      rows.forEach(r=>{
        const tr = document.createElement('tr');
        columns.forEach(c=>{
          const td = document.createElement('td');
          const val = typeof c.render === 'function' ? c.render(r) : (r[c.key] ?? '');
          td.innerHTML = val;
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      return table;
    }
  };
})(window);
