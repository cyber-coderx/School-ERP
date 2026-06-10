// Minimal front-end JS. Add Chart.js usage or other UI enhancements here.
document.addEventListener('DOMContentLoaded', function(){
  const canvas = document.getElementById('mainChart');
  if (!canvas) return;
  const students = parseInt(canvas.dataset.students || '0',10);
  const teachers = parseInt(canvas.dataset.teachers || '0',10);
  const fees = parseFloat(canvas.dataset.fees || '0');
  if (typeof Chart === 'undefined') return;
  const ctx = canvas.getContext('2d');
  const chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Students','Teachers','Fees'],
      datasets: [{
        label: 'Overview',
        data: [students, teachers, Math.round(fees)],
        backgroundColor: ['#2563eb','#06b6d4','#f97316'],
        borderRadius: 6
      }]
    },
    options: {
      responsive: true,
      plugins: {legend:{display:false}},
      scales: {y:{beginAtZero:true}}
    }
  });
});
