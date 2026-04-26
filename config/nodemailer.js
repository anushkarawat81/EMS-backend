import { createTransport } from "nodemailer";

// Create a transporter using SMTP
const transporter = createTransport({
  host: "smtp-relay.brevo.com",
  port: 587,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});



//Create a function that will send the email

const sendEmail = async ({ to, subject, body }) => {
  console.log("hello", to, subject, body)
  const response = await transporter.sendMail({
    from: process.env.SENDER_EMAIL,
    to,
    subject,
    html: body
  })
  return response;
}

export default sendEmail