import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/auth/AuthLayout';
import { PasswordRecoveryFlow, RecoveryMethod } from '../components/auth/PasswordRecoveryFlow';
import { useProfileStore } from '../hooks/useProfileStore';

interface ForgotPasswordLocationState {
  method?: RecoveryMethod;
  email?: string;
  phone?: string;
}

export const ForgotPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { profile } = useProfileStore();
  const navState = (location.state as ForgotPasswordLocationState | null) || null;

  return (
    <AuthLayout>
      <PasswordRecoveryFlow
        initialMethod={navState?.method || 'email'}
        initialEmail={navState?.email || profile.email}
        initialPhone={navState?.phone || profile.phone}
        backLabel="Kembali ke Login"
        doneLabel="Kembali ke Login"
        successDescription="Kata sandi berhasil diperbarui. Silakan masuk kembali ke akun Anda."
        onBack={() => navigate('/login')}
        onDone={() => navigate('/login', { replace: true })}
      />
    </AuthLayout>
  );
};
