import { CommonModule } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { API_BASE_URL, AUTH_TOKEN_KEY } from './api';

@Component({
  imports: [CommonModule, FormsModule, RouterLink],
  selector: 'trip-planner',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class TripPlanner {
  private http = inject(HttpClient);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  protected readonly api = API_BASE_URL;

  protected authMode = signal<'login' | 'register'>('login');
  protected authenticated = signal(false);
  protected loading = signal(false);
  protected sidebarOpen = signal(true);
  protected fullName = '';
  protected email = '';
  protected password = '';
  protected authError = '';
  protected userName = 'Traveler';
  protected sessions = signal<any[]>([]);
  protected activeSession = signal<any | null>(null);
  protected messages = signal<any[]>([]);
  protected itinerary = signal<any | null>(null);
  protected draft = '';
  private token = '';

  constructor() {
    const currentRoute = this.route.snapshot.routeConfig?.path;
    this.authMode.set(currentRoute === 'register' ? 'register' : 'login');

    if (currentRoute === 'chat') {
      this.token = sessionStorage.getItem(AUTH_TOKEN_KEY) || '';
      this.authenticated.set(Boolean(this.token));
      this.http.get<any>(`${this.api}/users/me`, this.headers()).subscribe({
        next: (user) => {
          this.userName = user.full_name?.split(' ')[0] || 'Traveler';
          this.newSession();
          this.loadSessions();
        },
        error: () => this.logout(),
      });
    }
  }

  protected goToAuth(mode: 'login' | 'register') {
    this.router.navigateByUrl(`/${mode}`);
  }

  protected submitAuth() {
    this.authError = '';
    const endpoint = this.authMode() === 'register' ? '/auth/register' : '/auth/login';
    const body: any = { email: this.email, password: this.password };
    if (this.authMode() === 'register') body.full_name = this.fullName;
    this.http.post<any>(`${this.api}${endpoint}`, body).subscribe({
      next: (response) => {
        this.token = response.access_token;
        sessionStorage.setItem(AUTH_TOKEN_KEY, this.token);
        this.router.navigateByUrl('/chat');
      },
      error: (error) => this.authError = error.error?.detail || 'Unable to continue',
    });
  }

  private headers() {
    return { headers: new HttpHeaders({ Authorization: `Bearer ${this.token}` }) };
  }

  protected loadSessions() {
    this.http.get<any[]>(`${this.api}/chat/sessions`, this.headers()).subscribe((sessions) => {
      this.sessions.set(sessions);
      const activeId = this.activeSession()?.id;
      const activeSummary = sessions.find((session) => session.id === activeId);
      if (activeSummary) {
        this.activeSession.update((current) => ({ ...current, ...activeSummary }));
      }
    });
  }

  protected newSession() {
    this.activeSession.set(null);
    this.messages.set([]);
    this.itinerary.set(null);
    this.draft = '';
  }

  protected openSession(id: string) {
    this.http.get<any>(`${this.api}/chat/sessions/${id}`, this.headers()).subscribe((session) => {
      this.activeSession.set(session);
      this.messages.set(session.messages || []);
      this.itinerary.set(session.itinerary || null);
    });
  }

  protected sendMessage() {
    const message = this.draft.trim();
    if (!message) return;
    this.draft = '';
    this.messages.update((items) => [...items, { role: 'user', content: message }]);
    this.submitMessage(message);
  }

  protected retryFailedMessage(message: string) {
    if (this.loading()) return;
    this.messages.update((items) => items.filter((item) => item.retryMessage !== message));
    this.submitMessage(message);
  }

  private submitMessage(message: string) {
    this.loading.set(true);
    const activeSession = this.activeSession();
    if (activeSession) {
      this.sendToSession(activeSession.id, message);
      return;
    }

    this.http.post<any>(`${this.api}/chat/sessions`, {}, this.headers()).subscribe({
      next: (session) => {
        this.activeSession.set(session);
        this.sessions.update((items) => [session, ...items]);
        this.sendToSession(session.id, message);
      },
      error: (error) => this.showSendError(error, message),
    });
  }

  private sendToSession(sessionId: string, message: string) {
    this.http.post<any>(
      `${this.api}/chat/sessions/${sessionId}/messages`,
      { message },
      this.headers(),
    ).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.messages.update((items) => [...items, { role: 'assistant', content: response.message }]);
        if (response.itinerary) this.itinerary.set(response.itinerary);
        else if (response.status === 'needs_adjustment') this.itinerary.set(null);
        this.loadSessions();
      },
      error: (error) => this.showSendError(error, message),
    });
  }

  private showSendError(error: any, message: string) {
    this.loading.set(false);
    this.messages.update((items) => [...items, {
      role: 'assistant',
      content: error.error?.detail || 'I couldn’t generate the itinerary. Please try again.',
      retryMessage: message,
    }]);
  }

  protected logout() {
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
    this.authenticated.set(false);
    this.token = '';
    this.router.navigateByUrl('/login');
  }
}
