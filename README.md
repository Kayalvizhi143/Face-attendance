Face Recognition Attendance System 

How to Run

A web-based attendance management system that marks IN / OUT attendance using Face Recognition. Built with React, Node.js, Express, and PostgreSQL.


1) Backend Setup (Node.js)

Install dependencies:

cd backend
npm install

Start server:

npm start

Backend runs at:
http://localhost:4000/


2) Database Setup (PostgreSQL)

Create the required tables:

users

attendance

face_data

admins


(Matching the SQL schema included in /backend/models)


3) Frontend Setup (React)

Install dependencies:

cd frontend
npm install

Run frontend:

npm run dev

Frontend runs at:
http://localhost:5173/



* Default Admin Login

Username: admin

Password: 12345


* Notes:

Attendance supports separate IN & OUT columns

Face data stored in PostgreSQL


* GitHub Repository

https://github.com/Kayalvizhi143/Attendance-face-recognition.git


