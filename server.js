const express = require('express');
const path = require('path');

const app = express();

// Render จะกำหนด PORT ให้เอง
const PORT = process.env.PORT || 3000;

// Serve static files (html, css, js)
app.use(express.static(path.join(__dirname)));

// ถ้าเข้า route อื่นให้กลับไปหน้า index
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});