import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AUTH_TOKEN_KEY } from './api';

export const authGuard: CanActivateFn = () => {
  const router = inject(Router);
  return sessionStorage.getItem(AUTH_TOKEN_KEY)
    ? true
    : router.createUrlTree(['/login']);
};
