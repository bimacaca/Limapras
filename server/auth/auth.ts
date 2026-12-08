import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { query, queryOne } from '../db/database.js';

const JWT_SECRET = process.env.JWT_SECRET || 'limapras_secure_jwt_secret_key_2026_smkn5tangerang';

export interface UserPayload {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role_id: string;
  role_name: string;
  role_display_name: string;
  department?: string;
  compliance_status: string;
  violation_score: number;
  permissions: string[];
}

export interface AuthenticatedRequest extends Request {
  user?: UserPayload;
}

export function generateToken(user: UserPayload): string {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
      role_id: user.role_id,
      role_name: user.role_name,
      role_display_name: user.role_display_name,
      department: user.department,
      compliance_status: user.compliance_status,
      violation_score: user.violation_score,
      permissions: user.permissions
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

export function authenticateToken(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : (req.cookies && req.cookies.limapras_token);

  if (!token) {
    res.status(401).json({ error: 'Akses ditolak. Silakan login terlebih dahulu.' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as UserPayload;
    
    const freshUser = queryOne<{ id: string; status: string }>(
      'SELECT id, status FROM users WHERE id = ?',
      [decoded.id]
    );

    if (!freshUser || freshUser.status !== 'ACTIVE') {
      res.status(403).json({ error: 'Akun Anda tidak aktif atau telah dinonaktifkan oleh administrator.' });
      return;
    }

    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Sesi login telah kadaluarsa atau tidak valid. Silakan login kembali.' });
  }
}

export function requirePermission(permissionCode: string) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Tidak terotentikasi' });
      return;
    }

    if (req.user.role_name === 'ADMIN') {
      return next();
    }

    if (!req.user.permissions.includes(permissionCode)) {
      res.status(403).json({
        error: `Akses ditolak. Anda tidak memiliki hak akses (${permissionCode}) untuk melakukan tindakan ini.`
      });
      return;
    }

    next();
  };
}

export function requireAnyRole(roleNames: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Tidak terotentikasi' });
      return;
    }

    if (roleNames.includes(req.user.role_name)) {
      return next();
    }

    res.status(403).json({
      error: `Akses ditolak. Fitur ini hanya dapat diakses oleh role: ${roleNames.join(', ')}.`
    });
  };
}

export function getUserPermissions(roleId: string): string[] {
  const perms = query<{ code: string }>(
    `SELECT p.code 
     FROM permissions p 
     JOIN role_permissions rp ON p.id = rp.permission_id 
     WHERE rp.role_id = ?`,
    [roleId]
  );
  return perms.map(p => p.code);
}
