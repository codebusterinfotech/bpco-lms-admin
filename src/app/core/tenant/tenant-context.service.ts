// src/app/core/tenant/tenant-context.service.ts
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { linkDomain, resolveHost, singleWorkspaceName } from './resolve-host';

/**
 * Which workspace the admin app is on (DEC-32, see resolve-host.ts). The admin
 * app only makes sense on <name>.<appDomain>/admin; on the bare domain or a
 * central address (app., www.) it sends the person to the common sign-in at
 * app.<appDomain>/login.
 * Mirrors the learner repo's service by intent (duplicated, not shared).
 * SW1 single-workspace mode: every address is the one workspace, so nobody is sent away.
 */
@Injectable({ providedIn: 'root' })
export class TenantContextService {
  private _subdomain: string | null = null;

  constructor() {
    const host = window.location.hostname;
    const where = resolveHost(host, environment.appDomain, environment.singleWorkspace);
    if (where.kind === 'tenant') {
      this._subdomain = where.subdomain;
    } else if (host !== 'localhost') {
      const domain = linkDomain(host, environment.appDomain);
      const port = window.location.port ? `:${window.location.port}` : '';
      window.location.replace(`${window.location.protocol}//app.${domain}${port}/login`);
    }
  }

  get subdomain(): string | null {
    return this._subdomain;
  }

  get hasTenant(): boolean {
    return this._subdomain !== null;
  }

  /** SW1: one workspace on one site address: no central sign-in or "Switch workspace". */
  get isSingleWorkspace(): boolean {
    return singleWorkspaceName(environment.singleWorkspace) !== null;
  }

  get isSuperAdmin(): boolean {
    return this._subdomain === 'admin';
  }
}
