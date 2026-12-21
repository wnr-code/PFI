/* Apply the saved local appearance before CSS to avoid a theme flash. */
try {
  document.documentElement.dataset.theme = localStorage.getItem('pfi:theme') === 'day' ? 'day' : 'night';
} catch {
  document.documentElement.dataset.theme = 'night';
}
