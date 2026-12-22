// @ts-nocheck
import net from 'net';

/**
 * A small IMAP server for tests: real sockets and real protocol answers, so the
 * tests run the actual ImapFlow client. Folders hold { uid, subject, seen }.
 */
export async function startImap(folders, specialUse = {}) {
  const sockets = new Set();
  const state = { folders, logins: 0, flagged: [] };

  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
    socket.on('error', () => {});
    const send = (line) => { if (!socket.destroyed) socket.write(`${line}\r\n`); };
    let selected = null;
    let pending = '';
    send('* OK [CAPABILITY IMAP4rev1 MOVE] ready');

    const handle = (line) => {
      const [, tag, command, rest = ''] = /^(\S+) (UID \S+|\S+) ?(.*)$/i.exec(line);
      const ok = (text = 'done') => send(`${tag} OK ${text}`);
      const args = (rest.match(/"[^"]*"|\([^)]*\)|\S+/g) ?? []).map((arg) => arg.replace(/^"|"$/g, ''));
      const messages = () => folders[selected];

      switch (command.toUpperCase()) {
        case 'CAPABILITY': send('* CAPABILITY IMAP4rev1 MOVE'); return ok();
        case 'LOGIN': state.logins++; return ok();
        case 'LOGOUT': send('* BYE'); ok(); return socket.end();
        case 'LIST':
          if (args[1] === '') send('* LIST (\\Noselect) "/" ""');
          else for (const name of Object.keys(folders)) send(`* LIST (${specialUse[name] ?? ''}) "/" "${name}"`);
          return ok();
        case 'SELECT':
        case 'EXAMINE':
          if (!folders[args[0]]) return send(`${tag} NO [NONEXISTENT] no such folder`);
          [selected] = args;
          send(`* ${messages().length} EXISTS`);
          send('* OK [UIDVALIDITY 1] ok');
          send('* OK [UIDNEXT 1000] ok');
          return ok('[READ-WRITE] done');
        case 'STATUS': {
          const list = folders[args[0]];
          if (!list) return send(`${tag} NO [NONEXISTENT] no such folder`);
          send(`* STATUS "${args[0]}" (MESSAGES ${list.length} UNSEEN ${list.filter((m) => !m.seen).length})`);
          return ok();
        }
        case 'FETCH': {
          const [from, to = from] = args[0].split(':').map(Number);
          messages().forEach((message, index) => {
            if (index + 1 < from || index + 1 > to) return;
            const source = `From: a@example.com\r\nSubject: ${message.subject}\r\n\r\nText\r\n`;
            send(`* ${index + 1} FETCH (UID ${message.uid} FLAGS () BODY[] {${source.length}}\r\n${source})`);
          });
          return ok();
        }
        case 'UID MOVE': {
          const target = folders[args[1]];
          if (!target) return send(`${tag} NO [TRYCREATE] no such folder`);
          const index = messages().findIndex((m) => m.uid === Number(args[0]));
          if (index >= 0) {
            target.push(...messages().splice(index, 1));
            send(`* ${index + 1} EXPUNGE`);
          }
          return ok();
        }
        case 'UID STORE': state.flagged.push([Number(args[0]), args[2]]); return ok();
        default: return ok();
      }
    };

    socket.on('data', (data) => {
      const lines = (pending + data).split('\r\n');
      pending = lines.pop();
      lines.filter(Boolean).forEach(handle);
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    state,
    account: {
      id: 'a1', provider: 'custom', email: 'user@example.com', password: 'pw', useTLS: false,
      imapHost: '127.0.0.1', imapPort: server.address().port, smtpHost: '127.0.0.1', smtpPort: 1, createdAt: '',
    },
    dropConnections: () => sockets.forEach((socket) => socket.resetAndDestroy()),
    close: () => { sockets.forEach((socket) => socket.destroy()); server.close(); },
  };
}
