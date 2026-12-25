"""First-party cookie choice, localized across every generated page."""
from html import escape as h

COPY = {
'en': ('Cookie preferences', 'Your privacy matters',
       'We use necessary cookies to keep the site working. With your permission, we also measure visits, approximate location and tool usage to understand how SEO Discover Tool is used. You can change or withdraw your choice at any time.',
       'Accept statistics', 'Reject optional cookies', 'Cookie details', 'Strictly necessary · always active',
       'Sign-in session, guest trial protection, language preference and the cookie that remembers your choice for 180 days.',
       'Statistics · optional', 'When accepted, we measure page visits, IP address, approximate country, recent activity and browser tool usage. No advertising cookies. Refusing does not limit access.',
       'Could not save your choice. Optional statistics remain disabled. Please try again.'),
'es': ('Preferencias de cookies', 'Tu privacidad importa',
       'Utilizamos cookies necesarias para que el sitio funcione. Con tu permiso también medimos visitas, ubicación aproximada y uso de herramientas para conocer cómo se utiliza SEO Discover Tool. Puedes cambiar o retirar tu consentimiento en cualquier momento.',
       'Aceptar estadísticas', 'Rechazar cookies opcionales', 'Detalles de las cookies', 'Estrictamente necesarias · siempre activas',
       'Sesión de acceso, protección de pruebas, preferencia de idioma y la cookie que recuerda tu elección durante 180 días.',
       'Estadísticas · opcionales', 'Al aceptar, medimos visitas a páginas, dirección IP, país aproximado, actividad reciente y uso de herramientas del navegador. Sin cookies publicitarias. Rechazar no limita el acceso.',
       'No se pudo guardar tu elección. Las estadísticas opcionales siguen desactivadas. Intenta nuevamente.'),
'de': ('Cookie-Einstellungen', 'Ihre Privatsphäre zählt',
       'Wir verwenden notwendige Cookies für den Betrieb. Mit Ihrer Einwilligung messen wir auch Besuche, den ungefähren Standort und die Nutzung der Tools. Sie können Ihre Einwilligung jederzeit ändern oder widerrufen.',
       'Statistik akzeptieren', 'Optionale Cookies ablehnen', 'Cookie-Details', 'Unbedingt erforderlich · immer aktiv',
       'Anmeldesitzung, Testschutz, Spracheinstellung und ein Cookie, das Ihre Wahl 180 Tage speichert.',
       'Statistik · optional', 'Bei Zustimmung messen wir Seitenbesuche, IP-Adresse, ungefähres Land, letzte Aktivität und Nutzung der Browser-Tools. Keine Werbe-Cookies. Ablehnung schränkt den Zugang nicht ein.',
       'Ihre Wahl konnte nicht gespeichert werden. Optionale Statistiken bleiben deaktiviert. Bitte erneut versuchen.'),
'fr': ('Préférences de cookies', 'Votre vie privée compte',
       'Nous utilisons des cookies nécessaires au fonctionnement du site. Avec votre accord, nous mesurons aussi les visites, la localisation approximative et l’usage des outils. Vous pouvez modifier ou retirer votre consentement à tout moment.',
       'Accepter les statistiques', 'Refuser les cookies facultatifs', 'Détails des cookies', 'Strictement nécessaires · toujours actifs',
       'Session de connexion, protection des essais, langue et cookie mémorisant votre choix pendant 180 jours.',
       'Statistiques · facultatives', 'Avec votre accord, nous mesurons les pages visitées, l’adresse IP, le pays approximatif, l’activité récente et l’usage des outils navigateur. Aucun cookie publicitaire. Le refus ne limite pas l’accès.',
       'Votre choix n’a pas pu être enregistré. Les statistiques facultatives restent désactivées. Réessayez.'),
'it': ('Preferenze cookie', 'La tua privacy è importante',
       'Utilizziamo cookie necessari al funzionamento del sito. Con il tuo consenso misuriamo anche visite, posizione approssimativa e uso degli strumenti. Puoi modificare o revocare il consenso in qualsiasi momento.',
       'Accetta statistiche', 'Rifiuta i cookie facoltativi', 'Dettagli sui cookie', 'Strettamente necessari · sempre attivi',
       'Sessione di accesso, protezione delle prove, lingua e cookie che ricorda la scelta per 180 giorni.',
       'Statistiche · facoltative', 'Con il consenso misuriamo pagine visitate, indirizzo IP, paese approssimativo, attività recente e uso degli strumenti browser. Nessun cookie pubblicitario. Il rifiuto non limita l’accesso.',
       'Impossibile salvare la scelta. Le statistiche facoltative restano disattivate. Riprova.'),
'pt': ('Preferências de cookies', 'Sua privacidade importa',
       'Utilizamos cookies necessários para o funcionamento do site. Com sua permissão também medimos visitas, localização aproximada e uso de ferramentas. Você pode alterar ou revogar seu consentimento a qualquer momento.',
       'Aceitar estatísticas', 'Recusar cookies opcionais', 'Detalhes dos cookies', 'Estritamente necessários · sempre ativos',
       'Sessão de acesso, proteção de testes, idioma e cookie que guarda sua escolha por 180 dias.',
       'Estatísticas · opcionais', 'Com consentimento, medimos visitas a páginas, endereço IP, país aproximado, atividade recente e uso de ferramentas do navegador. Sem cookies publicitários. Recusar não limita o acesso.',
       'Não foi possível salvar sua escolha. As estatísticas opcionais continuam desativadas. Tente novamente.'),
}

def cookie_settings_button(lang, css_class='cookie-settings-link'):
    return f'<button type="button" class="{css_class}" data-cookie-settings>{h(COPY[lang][0])}</button>'

def cookie_banner(lang, privacy_url, privacy_title, logo):
    label, title, intro, accept, reject, details, necessary, necessary_text, stats, stats_text, error = map(h, COPY[lang])
    return (
        f'<aside id="privacy-banner" class="privacy-banner" aria-labelledby="privacy-title" hidden>'
        f'<div class="privacy-brand"><span class="brandmark">{logo}</span><h2 id="privacy-title" tabindex="-1">{title}</h2></div>'
        f'<p class="privacy-intro">{intro} <a href="{h(privacy_url)}">{h(privacy_title)}</a>.</p>'
        f'<details class="privacy-details"><summary>{details}</summary>'
        f'<div class="privacy-category"><strong>{necessary}</strong><p>{necessary_text}</p></div>'
        f'<div class="privacy-category"><strong>{stats}</strong><p>{stats_text}</p></div></details>'
        f'<p id="privacy-error" class="privacy-error" role="alert" hidden>{error}</p>'
        f'<div class="privacy-buttons"><button type="button" class="button secondary" data-cookie-choice="reject">{reject}</button>'
        f'<button type="button" class="button secondary" data-cookie-choice="accept">{accept}</button></div></aside>'
    )
