# Audit securite et roles - SCR Gestion

Date : 26/07/2026

## Synthese

La plateforme dispose maintenant d'une hierarchie de roles plus claire :

- Super Admin
- Admin SCR
- Direction
- Commercial
- Comptable
- Technicien
- Roles portail client

Les controles sensibles sont centralises cote API afin d'eviter les anciennes conditions dispersees du type "manager uniquement".

## Mesures appliquees

- Ajout du role systeme `super_admin`.
- Protection de la creation et modification des roles.
- Seul le Super Admin peut modifier un role systeme.
- Un utilisateur non autorise ne peut pas attribuer un role plus eleve que son niveau.
- Les roles personnalises peuvent heriter d'un profil de permissions existant.
- Neutralisation des alias de connexion de demonstration.
- Ajout de colonnes MFA : `mfaSecret`, `mfaEnabled`, `mfaRequired`.
- Ajout d'une double authentification TOTP pour les comptes marques comme obligatoires.
- Journalisation des evenements de connexion, echec MFA, succes MFA et actions sensibles.

## Comptes de production

- Compte Super Admin cree : `administration@scrtogo.com`.
- Comptes de demonstration desactives :
  - `tech@scr.local`
  - `commercial@scr.local`
  - `comptable@scr.local`
  - `direction@scr.local`

## Matrice d'acces V1

| Module | Super Admin | Admin SCR | Direction | Commercial | Comptable | Technicien | Client |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Accueil / centre actions | Oui | Oui | Oui | Oui | Oui | Oui | Portail |
| Clients / Sites | Oui | Oui | Oui | Oui | Non | Lecture limitee selon flux | Ses donnees |
| Equipements / QR | Oui | Oui | Oui | Oui | Non | Oui terrain | Ses equipements publies |
| SCR Code / terrain | Oui | Oui | Oui | Selon autorisation | Non | Oui | Non |
| Planning | Oui | Oui | Oui | Oui | Non | Ses interventions | Interventions publiees |
| Rapports | Oui | Oui | Validation | Consultation / suivi | Non | Creation / consultation propres rapports | Rapports publies |
| Atelier SCR | Oui | Oui | Oui | Suivi autorise | Non | Operations affectees | Non |
| Commercial / Devis | Oui | Oui | Oui | Oui | Selon besoin comptable | Non | Non |
| Comptabilite / Factures | Oui | Oui | Oui | Limite | Oui | Non | Devis/factures publies plus tard |
| RH / Personnel | Oui | Oui | Oui | Non | Non | Non | Non |
| Utilisateurs / Roles | Oui | Oui limite | Oui limite | Non | Non | Non | Non |
| QHSE / EAIE | Oui | Oui | Oui | Oui selon flux | Non | Contribution via rapport | Documents publies |

## Sauvegardes verifiees

- Sauvegarde SQLite pre-securite creee.
- Sauvegarde PostgreSQL pre-securite creee.
- Test de restauration SQLite effectue dans un fichier temporaire separe.
- Resultat : `PRAGMA integrity_check = ok`.

## Points restant a renforcer

- Interface de gestion MFA pour activer/desactiver proprement la 2FA depuis RH / Utilisateurs.
- Obligation progressive de MFA pour tous les comptes Admin SCR et Direction.
- Politique de rotation des mots de passe.
- Sauvegarde externalisee hors serveur Hetzner.
- Supervision externe avec alerte email/SMS.
- Test de securite externe avant generalisation a tous les clients.
