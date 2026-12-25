"""Private, localized Paddle checkout pages. Payments are handled in Paddle's iframe."""
from html import escape

COPY={
'en': ('Upgrade to Pro', 'Secure monthly subscription', 'US$17.99 / month', 'Renews automatically each month until canceled. The checkout shows your total before you pay.', 'Start checkout', 'Manage subscription', 'Back to my account', 'Test mode — no real payment will be taken.', 'Payment confirmed in test mode. Your real account has not been upgraded.', 'Payment confirmed. Your Pro access is ready.', 'Waiting for payment confirmation…', 'Checkout unavailable. Sign in with an eligible account or contact support.', 'Your payment is being verified. Do not pay again. Please check your account shortly.', 'Please review the Terms and Privacy Policy before continuing.'),
'es': ('Pásate a Pro', 'Suscripción mensual segura', 'US$17.99 / mes', 'Se renueva automáticamente cada mes hasta que canceles. El pago muestra el importe total antes de confirmar.', 'Iniciar pago', 'Gestionar suscripción', 'Volver a mi cuenta', 'Modo de prueba: no se realizará ningún cobro real.', 'Pago de prueba confirmado. Tu cuenta real no cambió de plan.', 'Pago confirmado. Tu acceso Pro está listo.', 'Esperando confirmación del pago…', 'Pago no disponible. Inicia sesión con una cuenta habilitada o contacta a soporte.', 'Estamos verificando el pago. No vuelvas a pagar. Revisa tu cuenta en unos minutos.', 'Consulta los Términos y la Política de privacidad antes de continuar.'),
'de': ('Upgrade auf Pro', 'Sicheres Monatsabo', '17,99 USD / Monat', 'Verlängert sich monatlich automatisch bis zur Kündigung. Der Gesamtbetrag wird vor der Zahlung angezeigt.', 'Zur Kasse', 'Abo verwalten', 'Zurück zu meinem Konto', 'Testmodus – keine echte Zahlung.', 'Testzahlung bestätigt. Dein echtes Konto bleibt unverändert.', 'Zahlung bestätigt. Pro ist verfügbar.', 'Zahlungsbestätigung ausstehend…', 'Zahlung nicht verfügbar. Melde dich mit einem berechtigten Konto an oder kontaktiere den Support.', 'Die Zahlung wird überprüft. Zahle nicht erneut. Prüfe dein Konto in Kürze.', 'Lies die Nutzungsbedingungen und Datenschutzrichtlinie.'),
'fr': ('Passer à Pro', 'Abonnement mensuel sécurisé', '17,99 USD / mois', 'Renouvellement automatique chaque mois jusqu’à résiliation. Le total est affiché avant le paiement.', 'Passer au paiement', 'Gérer l’abonnement', 'Retour à mon compte', 'Mode test : aucun paiement réel.', 'Paiement test confirmé. Votre compte réel reste inchangé.', 'Paiement confirmé. Votre accès Pro est prêt.', 'En attente de confirmation du paiement…', 'Paiement indisponible. Connectez-vous avec un compte éligible ou contactez le support.', 'Votre paiement est en cours de vérification. Ne payez pas à nouveau. Consultez bientôt votre compte.', 'Consultez les conditions et la politique de confidentialité.'),
'it': ('Passa a Pro', 'Abbonamento mensile sicuro', '17,99 USD / mese', 'Rinnovo automatico mensile fino alla disdetta. Il totale viene mostrato prima del pagamento.', 'Vai al pagamento', 'Gestisci abbonamento', 'Torna al mio account', 'Modalità test: nessun pagamento reale.', 'Pagamento di prova confermato. Il tuo account reale non è cambiato.', 'Pagamento confermato. Il tuo accesso Pro è pronto.', 'In attesa di conferma del pagamento…', 'Pagamento non disponibile. Accedi con un account abilitato o contatta il supporto.', 'Stiamo verificando il pagamento. Non pagare di nuovo. Controlla il tuo account tra poco.', 'Consulta i termini e l’informativa sulla privacy.'),
'pt': ('Mude para Pro', 'Assinatura mensal segura', 'US$17,99 / mês', 'Renovação automática mensal até o cancelamento. O total é exibido antes do pagamento.', 'Iniciar pagamento', 'Gerenciar assinatura', 'Voltar à minha conta', 'Modo de teste: nenhuma cobrança real.', 'Pagamento de teste confirmado. Sua conta real não mudou de plano.', 'Pagamento confirmado. Seu acesso Pro está pronto.', 'Aguardando confirmação do pagamento…', 'Pagamento indisponível. Entre com uma conta habilitada ou fale com o suporte.', 'Estamos verificando o pagamento. Não pague novamente. Verifique sua conta em breve.', 'Consulte os termos e a política de privacidade.')
}
# The fee is a commercial pricing component, not a tax. Paddle remains the
# source of jurisdiction-specific tax amounts and the total stays USD 17.99.
BREAKDOWN={
'en': ('Pro plan', 'Service fee', 'Total per month', 'Applicable taxes are included in the total; Paddle calculates them based on your location.', 'US$14.99', 'US$3.00'),
'es': ('Plan Pro', 'Cargo de servicio', 'Total mensual', 'Los impuestos aplicables están incluidos en el total; Paddle los calcula según tu ubicación.', 'US$14.99', 'US$3.00'),
'de': ('Pro-Tarif', 'Servicegebühr', 'Gesamt pro Monat', 'Anfallende Steuern sind im Gesamtbetrag enthalten; Paddle berechnet sie anhand deines Standorts.', '14,99 USD', '3,00 USD'),
'fr': ('Offre Pro', 'Frais de service', 'Total par mois', 'Les taxes applicables sont incluses dans le total ; Paddle les calcule selon votre localisation.', '14,99 USD', '3,00 USD'),
'it': ('Piano Pro', 'Costo di servizio', 'Totale mensile', 'Le imposte applicabili sono incluse nel totale; Paddle le calcola in base alla tua posizione.', '14,99 USD', '3,00 USD'),
'pt': ('Plano Pro', 'Taxa de serviço', 'Total mensal', 'Os impostos aplicáveis estão incluídos no total; a Paddle os calcula de acordo com sua localização.', 'US$14,99', 'US$3,00')
}
def checkout_page(lang,url,legal_title):
    title, subtitle, price, renewal, start, manage, back, test, test_done, done, pending, unavailable, verifying, legal = map(escape,COPY[lang])
    plan, fee, total, tax_note, base_price, service_price = map(escape,BREAKDOWN[lang])
    body=f"""<main class="checkout-workspace" id="paddle-checkout"
      data-test="{test}" data-test-done="{test_done}" data-done="{done}" data-pending="{pending}" data-unavailable="{unavailable}" data-verifying="{verifying}">
      <a class="checkout-back" href="{url('account',lang)}">← {back}</a>
      <h1>{title}</h1>
      <div class="checkout-layout">
      <section class="formcard checkout-summary"><span class="pill">Pro</span><h2>SEO Discover Pro</h2>
      <dl class="checkout-breakdown">
        <div><dt>{plan}</dt><dd>{base_price}</dd></div>
        <div><dt>{fee}</dt><dd>{service_price}</dd></div>
      </dl>
      <div class="checkout-total"><span>{total}</span><div class="checkout-price">{price}</div></div>
      <p class="checkout-tax-note subtle">{tax_note}</p><p>{renewal}</p>
      <p class="subtle">{legal}</p><p><a href="{url('terms',lang)}">{escape(legal_title('terms',lang))}</a> · <a href="{url('privacy',lang)}">{escape(legal_title('privacy',lang))}</a></p>
      <p class="notice" id="paddle-test" hidden>{test}</p>
      <button class="button" type="button" id="paddle-start" hidden>{start}</button>
      <button class="button secondary" type="button" id="paddle-portal" hidden>{manage}</button>
      </section>
      <section class="formcard checkout-payment"><h2>{subtitle}</h2><p id="paddle-status" role="status" aria-live="polite">{pending}</p>
      <div class="paddle-payment-frame"></div></section></div></main>"""
    return title,subtitle,body
