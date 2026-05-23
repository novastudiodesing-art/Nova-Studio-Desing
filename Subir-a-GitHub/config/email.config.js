// ============================================
// Email Configuration — Nova Studio
// ============================================
// 
// Para Gmail, necesitas una "Contraseña de aplicación":
// 1. Ve a https://myaccount.google.com/apppasswords
// 2. Genera una nueva contraseña para "Correo" > "Windows"
// 3. Copia la contraseña de 16 caracteres aquí abajo
//
// Para Outlook/Hotmail, usa:
//   host: 'smtp.office365.com', port: 587
//
// Para Yahoo, usa:
//   host: 'smtp.mail.yahoo.com', port: 465, secure: true
//

module.exports = {
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    auth: {
        user: 'novastudiodesing@gmail.com',
        pass: 'pbop nfvm wucf bhqr'
    },
    from: {
        name: 'Nova Studio',
        address: 'novastudiodesing@gmail.com'
    }
};
