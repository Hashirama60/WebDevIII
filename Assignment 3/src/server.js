require('dotenv').config();

const app = require('./app');
const connectDatabase = require('./config/db');

const port = Number(process.env.PORT) || 5000;

connectDatabase()
  .then(() => {
    app.listen(port, () => console.log(`Inventory API listening on port ${port}`));
  })
  .catch((err) => {
    console.error(`Failed to start: ${err.message}`);
    process.exit(1);
  });
