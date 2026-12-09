// starts the API and both consumers as three separate processes
import { spawn } from 'node:child_process';

for (const file of ['src/server.js', 'src/consumers/notification.js', 'src/consumers/audit.js']) {
  spawn(process.execPath, [file], { stdio: 'inherit' });
}
