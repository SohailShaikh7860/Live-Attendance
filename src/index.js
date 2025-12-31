import express from 'express';
import dotenv from 'dotenv';
import {ConnectDB} from './DB/Database.js';
import userRoutes from './routes/user.route.js';
import classRoutes from './routes/class.route.js';
import studentRoutes from './routes/student.route.js';
import attendanceRoutes from './routes/attendance.route.js';
import { initializeWebSocket } from './websocket/wsServer.js';
dotenv.config();
const app = express();

const PORT = process.env.PORT || 3001;

app.use(express.json());

app.get('/', (req, res) => {
  res.send('Live Attendance Backend is running!');
});


app.use('/auth',userRoutes);
app.use('/class', classRoutes);
app.use('/students', studentRoutes);
app.use('/attendance', attendanceRoutes);

const startServer = async () => {
  try {
    await ConnectDB();
    const server = app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });

    initializeWebSocket(server);
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();