import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { API_BASE_URL, AUTH_TOKEN_KEY } from './api';
import { routes } from './app.routes';
import { authGuard } from './auth.guard';
import { ProfilePage } from './profile-page';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes)],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should protect the profile route', () => {
    const profileRoute = routes.find((route) => route.path === 'profile');
    expect(profileRoute?.component).toBe(ProfilePage);
    expect(profileRoute?.canActivate).toContain(authGuard);
  });

  it('starts with a blank chat and opens saved history only when selected', async () => {
    sessionStorage.setItem(AUTH_TOKEN_KEY, 'test-token');
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    fixture.detectChanges();
    await router.navigateByUrl('/chat');
    fixture.detectChanges();

    const http = TestBed.inject(HttpTestingController);
    http.expectOne(`${API_BASE_URL}/users/me`).flush({ full_name: 'Traveler' });
    http.expectOne(`${API_BASE_URL}/chat/sessions`).flush([{ id: 'session-1', title: 'Manali trip' }]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.session-item')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.itinerary-pane')).toBeNull();
    expect(fixture.nativeElement.querySelector('.welcome-message')?.textContent).toContain('Where are we going?');

    (fixture.nativeElement.querySelector('.session-item') as HTMLButtonElement).click();
    const savedItinerary = {
      id: 'itinerary-1',
      destination: 'Manali',
      number_of_days: 4,
      currency: 'INR',
      budget: 30000,
      days: [],
    };
    http.expectOne(`${API_BASE_URL}/chat/sessions/session-1`).flush({
      id: 'session-1',
      title: 'Manali trip',
      messages: [],
      itinerary: savedItinerary,
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.itinerary-pane')).toBeTruthy();

    const input = fixture.nativeElement.querySelector('.composer input') as HTMLInputElement;
    input.value = 'Add a relaxed evening';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();

    http.expectOne(`${API_BASE_URL}/chat/sessions/session-1/messages`).flush({
      session_id: 'session-1',
      status: 'itinerary_ready',
      message: 'I updated your plan.',
      itinerary: savedItinerary,
    });
    http.expectOne(`${API_BASE_URL}/chat/sessions`).flush([{ id: 'session-1', title: 'Manali trip' }]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.itinerary-pane')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.itinerary-pane h2')?.textContent).toContain('Manali');
    http.expectNone(`${API_BASE_URL}/chat/sessions/session-1`);

    input.value = 'Use a more realistic budget';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();

    http.expectOne(`${API_BASE_URL}/chat/sessions/session-1/messages`).flush({
      session_id: 'session-1',
      status: 'needs_adjustment',
      message: 'The current budget is not realistic for this trip.',
      itinerary: null,
    });
    http.expectOne(`${API_BASE_URL}/chat/sessions`).flush([{ id: 'session-1', title: 'Manali trip' }]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.itinerary-pane')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('The current budget is not realistic');
    http.verify();
    fixture.destroy();
    sessionStorage.removeItem(AUTH_TOKEN_KEY);
  });
});
