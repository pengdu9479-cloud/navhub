import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api';
import { BrandMark, IconAlert, IconChevronRight } from '../icons';

interface LoginProps {
  initialized: boolean;
  siteTitle: string;
  onDone: () => Promise<void> | void;
}

export function Login({ initialized, siteTitle, onDone }: LoginProps) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [title, setTitle] = useState(siteTitle || '导航坞');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const isSetup = !initialized;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (isSetup) {
      if (password.length < 6) {
        setError('密码至少需要 6 位');
        return;
      }
      if (password !== confirm) {
        setError('两次输入的密码不一致');
        return;
      }
    }
    if (!password) {
      setError('请输入密码');
      return;
    }

    setBusy(true);
    try {
      if (isSetup) {
        await api.setup(password, title.trim() || '导航坞');
      } else {
        await api.login(password);
      }
      await onDone();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : '网络异常，请稍后重试');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <BrandMark size={46} />
          <div>
            <strong>导航坞</strong>
            <span>NavHub · 自托管导航与书签中心</span>
          </div>
        </div>

        <h1>{isSetup ? '初始化你的导航坞' : '欢迎回来'}</h1>
        <p className="auth-sub">
          {isSetup
            ? '第一次使用，请设置管理密码。之后在任何电脑、手机上打开这个地址即可查看常用网页、备份书签。'
            : '输入管理密码，进入你的常用网页与书签备份中心。'}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          {isSetup ? (
            <label className="field">
              <span>站点名称</span>
              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="导航坞"
                maxLength={40}
                autoComplete="off"
              />
            </label>
          ) : null}

          <label className="field">
            <span>{isSetup ? '设置密码' : '管理密码'}</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={isSetup ? '至少 6 位，建议字母 + 数字' : '请输入密码'}
              autoComplete={isSetup ? 'new-password' : 'current-password'}
              autoFocus={!isSetup}
              maxLength={200}
            />
          </label>

          {isSetup ? (
            <label className="field">
              <span>确认密码</span>
              <input
                type="password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                placeholder="再输入一次"
                autoComplete="new-password"
                maxLength={200}
              />
            </label>
          ) : null}

          {error ? (
            <p className="form-error">
              <IconAlert size={15} />
              {error}
            </p>
          ) : null}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? '请稍候…' : isSetup ? '开始使用' : '进入导航坞'}
            {!busy ? <IconChevronRight size={17} /> : null}
          </button>
        </form>

        <p className="auth-foot">
          {isSetup
            ? '密码保存在你自己的 NAS 上，只用于本机登录。忘记密码可删除数据目录下的 navhub.db 重新初始化。'
            : '默认登录状态保持 30 天。'}
        </p>
      </div>
      <p className="auth-credit">NavHub · 数据完全存放在你的飞牛 NAS 中</p>
    </div>
  );
}
