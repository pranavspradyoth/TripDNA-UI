import { Routes } from '@angular/router';
import { authGuard } from './auth.guard';
import { ProfilePage } from './profile-page';
import { TripPlanner } from './trip-planner';

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: TripPlanner },
  { path: 'register', component: TripPlanner },
  { path: 'chat', component: TripPlanner, canActivate: [authGuard] },
  { path: 'profile', component: ProfilePage, canActivate: [authGuard] },
  { path: '**', redirectTo: 'login' },
];
