// ============================================
// NOVA STUDIO — Backend Server
// ============================================
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const nodemailer = require('nodemailer');
require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

const app = express();
const PORT = process.env.PORT || 3000;

// Database file path (JSON-based for simplicity)
const DB_PATH = path.join(__dirname, '../data', 'messages.json');

// ============================================
// Email Transporter Setup
// ============================================
let emailTransporter = null;
let emailConfig = null;
let emailMode = 'none'; // 'real', 'test', or 'none'

async function initEmail() {
    let useEthereal = false;

    try {
        // Clear cache so changes to email.config.js take effect on restart
        const configPath = require.resolve('../config/email.config');
        delete require.cache[configPath];
        emailConfig = require('../config/email.config');

        // Check if credentials are still default/placeholder
        const user = emailConfig.auth.user || '';
        if (user.includes('TU_EMAIL') || user.includes('XXXX') || user === '' || user.includes('ejemplo')) {
            throw new Error('Credenciales por defecto detectadas');
        }

        const realTransporter = nodemailer.createTransport({
            host: emailConfig.host,
            port: emailConfig.port,
            secure: emailConfig.secure,
            auth: emailConfig.auth
        });

        // Verify the connection actually works
        await realTransporter.verify();
        emailTransporter = realTransporter;
        emailMode = 'real';
        console.log(`📧 Email SMTP verificado correctamente (${emailConfig.auth.user})`);
    } catch (err) {
        console.log(`⚠️  SMTP falló: ${err.message}`);
        useEthereal = true;
    }

    if (useEthereal) {
        console.log('📧 Configurando Ethereal (modo pruebas automático)...');
        try {
            const testAccount = await nodemailer.createTestAccount();
            emailConfig = {
                from: { name: 'Nova Studio', address: testAccount.user }
            };
            emailTransporter = nodemailer.createTransport({
                host: 'smtp.ethereal.email',
                port: 587,
                secure: false,
                auth: {
                    user: testAccount.user,
                    pass: testAccount.pass
                }
            });
            emailMode = 'test';
            console.log('✅ Ethereal activo — los emails se capturan en un link de preview.');
        } catch (ethErr) {
            console.warn('⚠️  No se pudo configurar email. Las respuestas se guardarán sin enviar.');
        }
    }
}


// ============================================
// Middleware
// ============================================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, '../public')));

// ============================================
// Helper: Read/Write database
// ============================================
function readDB() {
    try {
        if (!fs.existsSync(DB_PATH)) {
            // Create data directory and initial file
            fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
            fs.writeFileSync(DB_PATH, JSON.stringify({ messages: [], subscribers: [] }, null, 2));
        }
        const data = fs.readFileSync(DB_PATH, 'utf-8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Error reading database:', err);
        return { messages: [], subscribers: [] };
    }
}

function writeDB(data) {
    try {
        fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
        fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error('Error writing database:', err);
        return false;
    }
}

// ============================================
// API Routes
// ============================================

// POST /api/contact — Handle contact form submissions
app.post('/api/contact', async (req, res) => {
    const { name, email, message } = req.body;

    // Validation
    if (!name || !name.trim()) {
        return res.status(400).json({ success: false, error: 'El nombre es requerido.' });
    }
    if (!email || !email.trim()) {
        return res.status(400).json({ success: false, error: 'El email es requerido.' });
    }
    // Simple email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, error: 'Por favor ingresa un email válido.' });
    }
    if (!message || !message.trim()) {
        return res.status(400).json({ success: false, error: 'El mensaje es requerido.' });
    }
    if (message.trim().length < 10) {
        return res.status(400).json({ success: false, error: 'El mensaje debe tener al menos 10 caracteres.' });
    }

    // Save message
    const db = readDB();
    const newMessage = {
        id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        message: message.trim(),
        createdAt: new Date().toISOString(),
        read: false
    };

    db.messages.push(newMessage);
    let saved = writeDB(db);

    if (!saved) {
        return res.status(500).json({ success: false, error: 'Error al guardar el mensaje. Intenta de nuevo.' });
    }

    console.log(`✉️  Nuevo mensaje de ${newMessage.name} (${newMessage.email})`);

    // 1. Responder al cliente inmediatamente para que no haya delay
    res.status(201).json({
        success: true,
        message: '¡Mensaje enviado exitosamente! Nos pondremos en contacto contigo pronto.',
        data: { id: newMessage.id }
    });

    // 2. Auto-reply Bot (se ejecuta en segundo plano)
    if (emailTransporter) {
        const autoReplyHtml = `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0a0a0f; color: #f0f0f5; border-radius: 16px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #F26522, #e05a1a); padding: 32px 40px;">
                <h1 style="margin: 0; font-size: 24px; color: white;">◆ Nova Studio</h1>
            </div>
            <div style="padding: 40px;">
                <h2 style="font-size: 20px; margin: 0 0 16px; color: #f0f0f5;">¡Hola ${newMessage.name}! Hemos recibido tu mensaje</h2>
                <p style="color: #9495a5; font-size: 15px; line-height: 1.8; margin: 0 0 24px;">
                    Gracias por ponerte en contacto con Nova Studio. Este es un mensaje automático para confirmarte que hemos recibido tu consulta correctamente. Nuestro equipo lo revisará y te responderemos a la brevedad posible.
                </p>
                <hr style="border: none; border-top: 1px solid rgba(255,255,255,0.08); margin: 32px 0;">
                <div style="background: #12121a; border-radius: 12px; padding: 20px; border: 1px solid rgba(255,255,255,0.06);">
                    <p style="color: #5c5d6e; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 8px;">Tu mensaje original:</p>
                    <p style="color: #9495a5; font-size: 14px; line-height: 1.6; margin: 0; font-style: italic;">${newMessage.message}</p>
                </div>
            </div>
            <div style="padding: 24px 40px; background: #12121a; text-align: center; border-top: 1px solid rgba(255,255,255,0.06);">
                <p style="color: #5c5d6e; font-size: 12px; margin: 0;">© 2026 Nova Studio · Diseño Digital Premium</p>
            </div>
        </div>
        `;

        try {
            const info = await emailTransporter.sendMail({
                from: `"${emailConfig.from.name}" <${emailConfig.from.address}>`,
                to: newMessage.email,
                subject: 'Hemos recibido tu mensaje - Nova Studio',
                html: autoReplyHtml
            });

            // Guardamos el registro de la auto-respuesta en la base de datos
            // Recargamos db por si hubo cambios rápidos
            const currentDb = readDB();
            const msgRef = currentDb.messages.find(m => m.id === newMessage.id);
            if (msgRef) {
                if (!msgRef.replies) msgRef.replies = [];
                msgRef.replies.push({
                    replyMessage: "[Auto-respuesta automática] Confirmación de recepción enviada al cliente.",
                    subject: 'Hemos recibido tu mensaje - Nova Studio',
                    sentAt: new Date().toISOString(),
                    previewUrl: emailMode === 'test' ? nodemailer.getTestMessageUrl(info) : null
                });
                msgRef.replied = true;
                writeDB(currentDb);
            }
            console.log(`🤖 Auto-respuesta enviada a ${newMessage.email}`);
        } catch (err) {
            console.error('Error enviando auto-respuesta:', err.message);
        }
    }
});

// GET /api/messages — Get all messages (admin endpoint)
app.get('/api/messages', (req, res) => {
    const db = readDB();
    const messages = db.messages.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
        success: true,
        total: messages.length,
        unread: messages.filter(m => !m.read).length,
        data: messages
    });
});

// PATCH /api/messages/:id/read — Mark a message as read
app.patch('/api/messages/:id/read', (req, res) => {
    const db = readDB();
    const message = db.messages.find(m => m.id === req.params.id);

    if (!message) {
        return res.status(404).json({ success: false, error: 'Mensaje no encontrado.' });
    }

    message.read = true;
    writeDB(db);

    res.json({ success: true, message: 'Mensaje marcado como leído.' });
});

// DELETE /api/messages/:id — Delete a message
app.delete('/api/messages/:id', (req, res) => {
    const db = readDB();
    const index = db.messages.findIndex(m => m.id === req.params.id);

    if (index === -1) {
        return res.status(404).json({ success: false, error: 'Mensaje no encontrado.' });
    }

    db.messages.splice(index, 1);
    writeDB(db);

    res.json({ success: true, message: 'Mensaje eliminado.' });
});

// POST /api/messages/:id/reply — Reply to a message via email
app.post('/api/messages/:id/reply', async (req, res) => {
    const { subject, replyMessage } = req.body;

    if (!replyMessage || !replyMessage.trim()) {
        return res.status(400).json({ success: false, error: 'La respuesta es requerida.' });
    }

    // Find the original message
    const db = readDB();
    const message = db.messages.find(m => m.id === req.params.id);

    if (!message) {
        return res.status(404).json({ success: false, error: 'Mensaje no encontrado.' });
    }

    if (!emailTransporter) {
        return res.status(503).json({
            success: false,
            error: 'Email no configurado. Edita email.config.js con tus credenciales SMTP.'
        });
    }

    // Build the HTML email
    const htmlEmail = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0a0a0f; color: #f0f0f5; border-radius: 16px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6, #a855f7); padding: 32px 40px;">
            <h1 style="margin: 0; font-size: 24px; color: white;">◆ Nova Studio</h1>
        </div>
        <div style="padding: 40px;">
            <p style="color: #9495a5; font-size: 14px; margin: 0 0 8px;">Hola ${message.name},</p>
            <div style="font-size: 15px; line-height: 1.8; color: #f0f0f5; margin: 20px 0; white-space: pre-wrap;">${replyMessage.trim()}</div>
            <hr style="border: none; border-top: 1px solid rgba(255,255,255,0.08); margin: 32px 0;">
            <div style="background: #12121a; border-radius: 12px; padding: 20px; border: 1px solid rgba(255,255,255,0.06);">
                <p style="color: #5c5d6e; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 8px;">Tu mensaje original:</p>
                <p style="color: #9495a5; font-size: 14px; line-height: 1.6; margin: 0; font-style: italic;">${message.message}</p>
            </div>
        </div>
        <div style="padding: 24px 40px; background: #12121a; text-align: center; border-top: 1px solid rgba(255,255,255,0.06);">
            <p style="color: #5c5d6e; font-size: 12px; margin: 0;">© 2026 Nova Studio · Diseño Digital Premium</p>
        </div>
    </div>
    `;

    try {
        const info = await emailTransporter.sendMail({
            from: `"${emailConfig.from.name}" <${emailConfig.from.address}>`,
            to: message.email,
            subject: subject || `Re: Tu mensaje en Nova Studio`,
            html: htmlEmail
        });

        // Get preview URL for Ethereal test mode
        let previewUrl = null;
        if (emailMode === 'test') {
            previewUrl = nodemailer.getTestMessageUrl(info);
            console.log(`🔗 Preview del email: ${previewUrl}`);
        }

        // Save reply in database
        if (!message.replies) message.replies = [];
        message.replies.push({
            replyMessage: replyMessage.trim(),
            subject: subject || 'Re: Tu mensaje en Nova Studio',
            sentAt: new Date().toISOString(),
            previewUrl: previewUrl || null
        });
        message.read = true;
        message.replied = true;
        writeDB(db);

        console.log(`📨 Respuesta enviada a ${message.name} (${message.email})`);

        const responseMsg = emailMode === 'test'
            ? `Respuesta capturada en modo pruebas`
            : `Respuesta enviada exitosamente a ${message.email}`;

        res.json({
            success: true,
            message: responseMsg,
            previewUrl: previewUrl,
            mode: emailMode
        });
    } catch (err) {
        console.error('Error enviando email:', err);
        res.status(500).json({
            success: false,
            error: `Error al enviar el email: ${err.message}`
        });
    }
});

// POST /api/subscribe — Newsletter subscription
app.post('/api/subscribe', async (req, res) => {
    const { email } = req.body;

    if (!email || !email.trim()) {
        return res.status(400).json({ success: false, error: 'El email es requerido.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ success: false, error: 'Por favor ingresa un email válido.' });
    }

    const db = readDB();
    const normalizedEmail = email.trim().toLowerCase();

    // Check for duplicates
    if (db.subscribers.some(s => s.email === normalizedEmail)) {
        return res.status(409).json({ success: false, error: 'Este email ya está suscrito.' });
    }

    db.subscribers.push({
        email: normalizedEmail,
        subscribedAt: new Date().toISOString()
    });

    writeDB(db);
    console.log(`📬 Nuevo suscriptor: ${normalizedEmail}`);

    // Send welcome email
    if (emailTransporter) {
        const welcomeHtml = `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #0a0a0f; color: #f0f0f5; border-radius: 16px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #6366f1, #8b5cf6, #a855f7); padding: 40px; text-align: center;">
                <h1 style="margin: 0; font-size: 28px; color: white;">◆ Nova Studio</h1>
                <p style="margin: 12px 0 0; color: rgba(255,255,255,0.85); font-size: 14px;">Newsletter — Tendencias Digitales</p>
            </div>
            <div style="padding: 40px;">
                <h2 style="font-size: 22px; margin: 0 0 16px; color: #f0f0f5;">¡Bienvenido al newsletter! 🎉</h2>
                <p style="color: #9495a5; font-size: 15px; line-height: 1.8; margin: 0 0 24px;">
                    Gracias por suscribirte. A partir de ahora recibirás contenido exclusivo sobre el mundo digital directamente en tu bandeja de entrada.
                </p>

                <div style="background: #12121a; border-radius: 12px; padding: 24px; border: 1px solid rgba(255,255,255,0.06); margin-bottom: 24px;">
                    <p style="color: #8b5cf6; font-size: 12px; text-transform: uppercase; letter-spacing: 1.5px; font-weight: 600; margin: 0 0 16px;">Lo que recibirás</p>
                    <table style="width: 100%; border-collapse: collapse;">
                        <tr>
                            <td style="padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.04);">
                                <span style="color: #6366f1; font-size: 18px; margin-right: 12px;">🎨</span>
                                <span style="color: #f0f0f5; font-size: 14px;">Tendencias de diseño UI/UX</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.04);">
                                <span style="color: #6366f1; font-size: 18px; margin-right: 12px;">💻</span>
                                <span style="color: #f0f0f5; font-size: 14px;">Tips de desarrollo web y móvil</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.04);">
                                <span style="color: #6366f1; font-size: 18px; margin-right: 12px;">📊</span>
                                <span style="color: #f0f0f5; font-size: 14px;">Estrategias de marketing digital</span>
                            </td>
                        </tr>
                        <tr>
                            <td style="padding: 10px 0;">
                                <span style="color: #6366f1; font-size: 18px; margin-right: 12px;">🚀</span>
                                <span style="color: #f0f0f5; font-size: 14px;">Casos de éxito y novedades del sector</span>
                            </td>
                        </tr>
                    </table>
                </div>

                <p style="color: #9495a5; font-size: 14px; line-height: 1.7; margin: 0;">
                    ¿Tienes un proyecto en mente? Responde a este correo y cuéntanos cómo podemos ayudarte.
                </p>
            </div>
            <div style="padding: 24px 40px; background: #12121a; text-align: center; border-top: 1px solid rgba(255,255,255,0.06);">
                <p style="color: #5c5d6e; font-size: 12px; margin: 0;">© 2026 Nova Studio · Diseño Digital Premium</p>
                <p style="color: #5c5d6e; font-size: 11px; margin: 12px 0 0;">
                    ¿Ya no deseas recibir estas actualizaciones? <a href="http://localhost:3000/api/unsubscribe?email=${encodeURIComponent(normalizedEmail)}" style="color: #8b5cf6; text-decoration: underline;">Desuscríbete de nuestra lista</a>.
                </p>
            </div>
        </div>
        `;

        try {
            const info = await emailTransporter.sendMail({
                from: `"${emailConfig.from.name}" <${emailConfig.from.address}>`,
                to: normalizedEmail,
                subject: '¡Bienvenido al Newsletter de Nova Studio! 🎉',
                html: welcomeHtml
            });

            if (emailMode === 'test') {
                const previewUrl = nodemailer.getTestMessageUrl(info);
                console.log(`🔗 Preview del welcome email: ${previewUrl}`);
            }

            console.log(`📧 Email de bienvenida enviado a ${normalizedEmail}`);
        } catch (err) {
            console.error('Error enviando welcome email:', err.message);
        }
    }

    res.status(201).json({
        success: true,
        message: '¡Te has suscrito exitosamente!'
    });
});

// Helper for escapeHtml in server
function escapeHtml(text) {
    if (!text) return '';
    return text.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag])
    );
}

// GET /api/unsubscribe — Newsletter unsubscription
app.get('/api/unsubscribe', (req, res) => {
    const { email } = req.query;

    if (!email) {
        return res.status(400).send('<div style="font-family: Arial, sans-serif; text-align: center; margin-top: 50px;"><h1>Error</h1><p>Email es requerido para cancelar la suscripción.</p></div>');
    }

    const db = readDB();
    const normalizedEmail = email.trim().toLowerCase();
    
    const index = db.subscribers.findIndex(s => s.email === normalizedEmail);
    if (index === -1) {
        return res.send(`
            <div style="font-family: Arial, sans-serif; text-align: center; margin-top: 50px;">
                <h1 style="color: #F26522;">Nova Studio</h1>
                <p>El correo <strong>${escapeHtml(normalizedEmail)}</strong> no está suscrito o ya fue eliminado de la lista.</p>
                <a href="/">Volver al sitio web</a>
            </div>
        `);
    }

    db.subscribers.splice(index, 1);
    writeDB(db);
    console.log(`📭 Suscriptor eliminado: ${normalizedEmail}`);

    res.send(`
        <div style="font-family: Arial, sans-serif; text-align: center; margin-top: 50px;">
            <h1 style="color: #F26522;">Nova Studio</h1>
            <h2>Te has desuscrito correctamente</h2>
            <p>El correo <strong>${escapeHtml(normalizedEmail)}</strong> ha sido eliminado de nuestro newsletter.</p>
            <br>
            <a href="/" style="color: #8b5cf6; text-decoration: none; font-weight: bold;">Volver al sitio web</a>
        </div>
    `);
});

// GET /api/stats — Dashboard stats
app.get('/api/stats', (req, res) => {
    const db = readDB();

    res.json({
        success: true,
        data: {
            totalMessages: db.messages.length,
            unreadMessages: db.messages.filter(m => !m.read).length,
            totalSubscribers: db.subscribers.length,
            recentMessages: db.messages
                .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                .slice(0, 5)
        }
    });
});

// GET /api/subscribers — Get all subscribers
app.get('/api/subscribers', (req, res) => {
    const db = readDB();
    const subscribers = db.subscribers.sort((a, b) => new Date(b.subscribedAt) - new Date(a.subscribedAt));

    res.json({
        success: true,
        total: subscribers.length,
        data: subscribers
    });
});

// POST /api/chat — Chatbot endpoint
app.post('/api/chat', async (req, res) => {
    const { message } = req.body;

    if (!message || !message.trim()) {
        return res.status(400).json({ success: false, error: 'Mensaje vacío.' });
    }

    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === 'tu_clave_aqui') {
        return res.json({ 
            success: true, 
            reply: '¡Hola! Soy Nova AI. Mi cerebro (API Key de Gemini) aún no ha sido configurado en el archivo .env. Por favor, añádela para que pueda responder tus dudas.' 
        });
    }

    try {
        const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
        const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });

        const prompt = `Eres Nova AI, el asistente virtual de Nova Studio, una agencia de diseño y desarrollo web premium. Tu objetivo es ayudar a los visitantes, responder sus preguntas sobre servicios (diseño UI/UX, desarrollo web, apps, branding, marketing), y motivarlos a contactarnos. Sé muy breve (máximo 2 párrafos cortos), amigable, persuasivo y profesional. Usa emojis moderadamente.\n\nMensaje del visitante: "${message}"`;

        const result = await model.generateContent(prompt);
        const reply = result.response.text();

        res.json({ success: true, reply });
    } catch (error) {
        console.error('Error en Gemini AI:', error);
        res.status(500).json({ success: false, error: 'Hubo un error al procesar tu solicitud con la IA.' });
    }
});

// ============================================
// Admin panel route
// ============================================
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, '../public', 'admin.html'));
});

// ============================================
// Catch-all: serve index.html for SPA routes
// ============================================
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../public', 'index.html'));
});

// ============================================
// Start Server
// ============================================
async function startServer() {
    app.listen(PORT, '0.0.0.0', () => {
        console.log('');
        console.log('  ◆ ─────────────────────────────────────');
        console.log(`  ◆  Nova Studio Server`);
        console.log(`  ◆  Running on: http://0.0.0.0:${PORT}`);
        console.log('  ◆ ─────────────────────────────────────');
        console.log('');
    });
    
    // Initialize email after server is already listening to prevent cloud timeouts
    await initEmail();
}

startServer();
