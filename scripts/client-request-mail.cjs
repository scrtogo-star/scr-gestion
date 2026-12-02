const recipient = 'administration@scrtogo.com';
function configured(env = process.env) {
  return ['SCR_MAIL_TENANT_ID', 'SCR_MAIL_CLIENT_ID', 'SCR_MAIL_CLIENT_SECRET', 'SCR_MAIL_SENDER'].every(k => env[k]);
}
async function sendRequestMail(request, env = process.env, transport = fetch) {
  if (!configured(env)) return 'not_configured';
  const tokenResponse = await transport(`https://login.microsoftonline.com/${encodeURIComponent(env.SCR_MAIL_TENANT_ID)}/oauth2/v2.0/token`, {
    method: 'POST', signal: AbortSignal.timeout(15000),
    body: new URLSearchParams({ client_id: env.SCR_MAIL_CLIENT_ID, client_secret: env.SCR_MAIL_CLIENT_SECRET,
      scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials' })
  });
  if (!tokenResponse.ok) return 'failed';
  const token = (await tokenResponse.json()).access_token;
  if (!token) return 'failed';
  try {
    const response = await transport(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(env.SCR_MAIL_SENDER)}/sendMail`, {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: {
        subject: `[SCR ${request.requestNumber}] ${request.subject}`,
        body: { contentType: 'Text', content: `Nouvelle demande client\nClient : ${request.clientName}\nRéférence : ${request.requestNumber}\nPriorité : ${request.priority}\nObjet : ${request.subject}\n\n${request.description}\n\nConsulter SCR Gestion : https://app.scrtogo.com/` },
        toRecipients: [{ emailAddress: { address: recipient } }]
      }, saveToSentItems: true })
    });
    // Microsoft acceptance is not proof of delivery to the inbox.
    return response.status === 202 ? 'accepted' : 'failed';
  } catch { return 'uncertain'; }
}
module.exports = { configured, sendRequestMail, recipient };
