"""Localized support page and form messages."""
from html import escape as h

MAIL = 'hello@seodiscovertool.com'
COPY = {
'en': ('Questions about SEO Discover Tool? We are here to help.', 'Send us a message', 'Your name', 'Email address', 'Message', 'Send message', 'We use your information to respond to your request.', 'Email support', 'Message sent. Thank you for contacting us!', 'Please check your name, email and message.', 'Too many messages. Please try again later.', 'We could not send your message. Try again or email us directly.'),
'es': ('¿Tienes dudas sobre SEO Discover Tool? Estamos para ayudarte.', 'Envíanos un mensaje', 'Tu nombre', 'Correo electrónico', 'Mensaje', 'Enviar mensaje', 'Usamos tus datos para responder a tu consulta.', 'Soporte por correo', 'Mensaje enviado. ¡Gracias por contactarnos!', 'Revisa tu nombre, correo y mensaje.', 'Demasiados mensajes. Inténtalo más tarde.', 'No pudimos enviar tu mensaje. Inténtalo de nuevo o escríbenos directamente.'),
'de': ('Fragen zu SEO Discover Tool? Wir helfen dir gerne.', 'Schreib uns eine Nachricht', 'Dein Name', 'E-Mail-Adresse', 'Nachricht', 'Nachricht senden', 'Wir nutzen deine Angaben zur Beantwortung deiner Anfrage.', 'E-Mail-Support', 'Nachricht gesendet. Vielen Dank für deine Anfrage!', 'Bitte überprüfe Name, E-Mail und Nachricht.', 'Zu viele Nachrichten. Bitte versuche es später erneut.', 'Die Nachricht konnte nicht gesendet werden. Versuche es erneut oder schreibe uns direkt.'),
'fr': ('Des questions sur SEO Discover Tool ? Nous sommes là pour vous aider.', 'Envoyez-nous un message', 'Votre nom', 'Adresse e-mail', 'Message', 'Envoyer le message', 'Nous utilisons vos informations pour répondre à votre demande.', 'Assistance par e-mail', 'Message envoyé. Merci de nous avoir contactés !', 'Vérifiez votre nom, votre e-mail et votre message.', 'Trop de messages. Réessayez plus tard.', 'Impossible d’envoyer votre message. Réessayez ou écrivez-nous directement.'),
'it': ('Domande su SEO Discover Tool? Siamo qui per aiutarti.', 'Inviaci un messaggio', 'Il tuo nome', 'Indirizzo e-mail', 'Messaggio', 'Invia messaggio', 'Usiamo i tuoi dati per rispondere alla tua richiesta.', 'Assistenza via e-mail', 'Messaggio inviato. Grazie per averci contattato!', 'Controlla nome, e-mail e messaggio.', 'Troppi messaggi. Riprova più tardi.', 'Impossibile inviare il messaggio. Riprova o scrivici direttamente.'),
'pt': ('Dúvidas sobre SEO Discover Tool? Estamos aqui para ajudar.', 'Envie uma mensagem', 'Seu nome', 'Endereço de e-mail', 'Mensagem', 'Enviar mensagem', 'Usamos seus dados para responder à sua solicitação.', 'Suporte por e-mail', 'Mensagem enviada. Obrigado por entrar em contato!', 'Confira seu nome, e-mail e mensagem.', 'Mensagens demais. Tente novamente mais tarde.', 'Não foi possível enviar sua mensagem. Tente novamente ou escreva diretamente para nós.'),
}

def contact_page(lang, title, privacy_title, privacy_url, whatsapp, icon):
    desc, heading, name, email, message, send, note, support, sent, invalid, slow, failed = map(h, COPY[lang])
    body = f'''<main class="doc contact-page"><h1>{h(title)}</h1><p class="lead">{desc}</p>
<div class="contact-layout"><section class="formcard contact-form-card">
<h2>{heading}</h2><form id="contact-form" action="/contact.php" method="post" data-sent="{sent}" data-invalid="{invalid}" data-slow_down="{slow}" data-mail_unavailable="{failed}">
<div class="contact-fields"><label>{name}<input name="name" autocomplete="name" maxlength="100" required></label>
<label>{email}<input name="email" type="email" autocomplete="email" maxlength="254" required></label>
<label>{message}<textarea name="message" rows="6" minlength="5" maxlength="3000" required></textarea></label></div>
<div class="contact-trap" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></div>
<p class="contact-privacy">{note} <a href="{privacy_url}">{h(privacy_title)}</a>.</p>
<button class="button" type="submit" id="contact-submit">{icon} {send}</button>
<p id="contact-status" class="contact-status" role="status" aria-live="polite"></p></form></section>
<aside class="contact-channels"><section class="contact-card contact-email-card"><span class="contact-icon">{icon}</span><div><h2>{support}</h2><a class="contact-address" href="mailto:{MAIL}">{MAIL}</a></div></section>{whatsapp}</aside></div></main>'''
    return COPY[lang][0], body
