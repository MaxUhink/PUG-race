// Gemeinsam für server.mjs und scripts/packen.mjs: Kennung einer Datei nach ihrem Inhalt und welche Dateitypen sich packen lassen.
import crypto from 'node:crypto';
export const inhaltsKennung = daten => crypto.createHash('sha1').update(daten).digest('base64url').slice(0, 20);
export const PACKBAR = /json|javascript|html|css|svg|gltf|text\/plain/;
