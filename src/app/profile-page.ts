import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { API_BASE_URL, AUTH_TOKEN_KEY } from './api';

@Component({
  imports: [CommonModule, RouterLink],
  selector: 'tripdna-profile-page',
  styleUrl: './profile-page.scss',
  templateUrl: './profile-page.html',
})
export class ProfilePage implements OnInit {
  private http = inject(HttpClient);
  private router = inject(Router);
  protected profile = signal<any | null>(null);
  protected error = signal('');

  ngOnInit() {
    const token = sessionStorage.getItem(AUTH_TOKEN_KEY);
    if (!token) {
      this.router.navigateByUrl('/login');
      return;
    }

    this.http.get<any>(`${API_BASE_URL}/users/me`, {
      headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
    }).subscribe({
      next: (profile) => this.profile.set(profile),
      error: (error) => {
        this.error.set(error.error?.detail || 'Could not load your profile.');
        if (error.status === 401) this.logout();
      },
    });
  }

  protected logout() {
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    this.router.navigateByUrl('/login');
  }
}
