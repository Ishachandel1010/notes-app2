const express = require('express');
const { Sequelize, DataTypes } = require('sequelize');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MySQL Connection Setup
const sequelize = new Sequelize(
  process.env.DB_NAME || 'notesdb',
  process.env.DB_USER || 'notes_user',
  process.env.DB_PASSWORD || 'notes_password',
  {
    host: process.env.DB_HOST || 'db',
    dialect: 'mysql',
    logging: false
  }
);

// Define Note Model
const Note = sequelize.define('Note', {
  title: {
    type: DataTypes.STRING,
    allowNull: false
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: false
  }
});

// Retry logic to handle MySQL startup delay
async function connectWithRetry() {
  let retries = 5;
  while (retries) {
    try {
      await sequelize.authenticate();
      await sequelize.sync(); // Creates table if it doesn't exist
      console.log('Connected to MySQL successfully.');
      break;
    } catch (err) {
      console.log('MySQL not ready yet. Retrying in 5 seconds...', err.message);
      retries -= 1;
      await new Promise(res => setTimeout(res, 5000));
    }
  }
}

connectWithRetry();

// UI Endpoint
app.get('/', async (req, res) => {
  let notes = [];
  try {
    notes = await Note.findAll({ order: [['createdAt', 'DESC']] });
  } catch (err) {
    console.error(err);
  }

  const notesList = notes.map(n => `
    <div style="border: 1px solid #ccc; padding: 10px; margin-bottom: 10px; border-radius: 4px;">
      <h3>${n.title}</h3>
      <p>${n.content}</p>
      <small>${new Date(n.createdAt).toLocaleString()}</small>
    </div>
  `).join('');

  res.send(`
    <!DOCTYPE html>
    <html>
    <head><title>Two-Tier Notes App (MySQL)</title></head>
    <body style="font-family: sans-serif; max-width: 600px; margin: 40px auto; padding: 0 20px;">
      <h2>📝 Notes App (MySQL)</h2>
      <form action="/notes" method="POST" style="margin-bottom: 20px;">
        <input type="text" name="title" placeholder="Note Title" required style="width: 100%; padding: 8px; margin-bottom: 8px;"><br>
        <textarea name="content" placeholder="Note Content" required style="width: 100%; height: 80px; padding: 8px; margin-bottom: 8px;"></textarea><br>
        <button type="submit" style="padding: 8px 16px; cursor: pointer;">Add Note</button>
      </form>
      <hr>
      ${notesList || '<p>No notes found.</p>'}
    </body>
    </html>
  `);
});

// Create Note
app.post('/notes', async (req, res) => {
  const { title, content } = req.body;
  if (title && content) {
    await Note.create({ title, content });
  }
  res.redirect('/');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
