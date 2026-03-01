# Security Policy

## 🔐 Overview

DispatchAI handles **life-critical emergency data**. Security is not optional—it's essential. This document outlines our security practices, vulnerability reporting process, and commitment to protecting user data.

---

## 🛡️ Supported Versions

We actively maintain and provide security updates for the following versions:

| Version | Supported          | Status |
| ------- | ------------------ | ------ |
| 1.0.x   | ✅ Yes             | Current stable release |
| 0.9.x   | ⚠️ Limited         | Security fixes only |
| < 0.9   | ❌ No              | Please upgrade |

**Latest stable version**: v1.0.0  
**Recommended**: Always use the latest stable release for maximum security.

---

## 🚨 Reporting a Vulnerability

**⚠️ CRITICAL:** Do NOT create public GitHub issues for security vulnerabilities.

Life-critical systems require responsible disclosure. If you discover a security vulnerability:

### **Immediate Contact:**
📧 **Email**: security@dispatchai.com  
🔒 **Subject**: `[SECURITY] Vulnerability Report - [Brief Description]`

### **What to Include:**
1. **Description** - Detailed explanation of the vulnerability
2. **Impact** - Potential consequences (data exposure, service disruption, etc.)
3. **Steps to Reproduce** - Clear instructions to replicate the issue
4. **Affected Components** - Which parts of the system are vulnerable
5. **Suggested Fix** - If you have a solution (optional but appreciated)
6. **Your Contact Info** - For follow-up questions

### **Response Timeline:**
- ⏱️ **Initial Response**: Within 24 hours
- 🔍 **Assessment Complete**: Within 72 hours
- 🛠️ **Fix Development**: 7-14 days (depending on severity)
- 📢 **Public Disclosure**: After patch is deployed (coordinated with reporter)

### **Severity Classification:**

| Severity | Description | Example |
|----------|-------------|---------|
| 🔴 **CRITICAL** | Immediate life risk or data breach | GPS spoofing, unauthorized emergency dispatch |
| 🟠 **HIGH** | Significant security flaw | Authentication bypass, database exposure |
| 🟡 **MEDIUM** | Limited impact vulnerability | XSS, CSRF on non-critical pages |
| 🟢 **LOW** | Minor security concern | Information disclosure, rate limiting issues |

---

## 🔒 Security Measures

### **1. Data Protection**

#### **Encryption**
- ✅ **In Transit**: All API calls use HTTPS/TLS 1.3
- ✅ **At Rest**: MongoDB encryption at rest enabled
- ✅ **Credentials**: Environment variables, never hardcoded
- ✅ **API Keys**: Rotated every 90 days

#### **Sensitive Data Handling**
```javascript
// ❌ NEVER do this
const apiKey = "sk-ant-1234567890";

// ✅ ALWAYS do this
const apiKey = process.env.ANTHROPIC_API_KEY;
```

### **2. Authentication & Authorization**

- 🔐 **JWT Tokens**: 1-hour expiry, secure httpOnly cookies
- 👤 **Role-Based Access**: Dispatch, Hospital, User permissions
- 🚫 **Rate Limiting**: 100 requests/minute per IP
- 🔄 **Session Management**: Auto-logout after 30 min inactivity

### **3. API Security**

#### **Input Validation**
All user inputs are validated and sanitized:
```javascript
// Prevent SQL injection, XSS, NoSQL injection
app.use(helmet());
app.use(express.json({ limit: '10mb' }));
app.use(mongoSanitize());
app.use(xss());
```

#### **CORS Policy**
```javascript
// Only allow requests from trusted origins
const allowedOrigins = [
  'https://dispatchai-kappa.vercel.app',
  'https://dispatchai.com'
];
```

### **4. Infrastructure Security**

| Component | Security Measure |
|-----------|-----------------|
| **Database** | MongoDB Atlas with IP whitelist |
| **API Server** | Railway with environment isolation |
| **Frontend** | Vercel with DDoS protection |
| **WebSockets** | Socket.io with authentication |
| **DNS** | Cloudflare with SSL/TLS |

### **5. Dependency Management**

```bash
# Regular security audits
npm audit
npm audit fix

# Automated dependency updates
dependabot.yml configured
```

#### **Critical Dependencies:**
- 🔄 Updated weekly for security patches
- ⚠️ Never use deprecated packages
- 📦 Lock file committed to repo

---

## 🚫 Known Limitations & Risks

We believe in transparency. Here are current limitations:

### **Demo Environment**
⚠️ **The live demo uses test data only**
- No real emergency services are contacted
- No actual ambulances are dispatched
- GPS data is simulated for privacy

### **Production Deployment** (Future)
When deployed in real emergency systems:
- ✅ Will require government certification
- ✅ Will have redundant failover systems
- ✅ Will comply with medical data regulations (HIPAA-equivalent)
- ✅ Will undergo third-party security audits

---

## 🔐 Best Practices for Contributors

### **When Developing:**

1. **Never Commit Secrets**
   ```bash
   # Use .env files (already in .gitignore)
   MONGODB_URI=mongodb+srv://...
   ANTHROPIC_API_KEY=sk-ant-...
   ```

2. **Validate All Inputs**
   ```javascript
   // Always validate GPS coordinates
   if (!isValidLatitude(lat) || !isValidLongitude(lng)) {
     throw new Error('Invalid coordinates');
   }
   ```

3. **Sanitize Database Queries**
   ```javascript
   // Prevent NoSQL injection
   const incident = await Incident.findOne({
     _id: sanitize(req.params.id)
   });
   ```

4. **Use Helmet.js**
   ```javascript
   // Protect against common web vulnerabilities
   app.use(helmet({
     contentSecurityPolicy: true,
     crossOriginEmbedderPolicy: true
   }));
   ```

5. **Rate Limit Critical Endpoints**
   ```javascript
   // Prevent abuse of emergency dispatch
   const limiter = rateLimit({
     windowMs: 15 * 60 * 1000, // 15 minutes
     max: 100 // max 100 requests per windowMs
   });
   app.use('/api/dispatch', limiter);
   ```

---

## 🧪 Security Testing

### **Automated Scans:**
- ✅ **Snyk** - Dependency vulnerability scanning
- ✅ **ESLint Security Plugin** - Code security linting
- ✅ **OWASP ZAP** - Penetration testing (before production)

### **Manual Reviews:**
- Code review required for all PRs
- Security-focused review for auth/data handling code
- Quarterly security audits

### **Test Coverage:**
```bash
# Run security tests
npm run test:security

# Check for vulnerabilities
npm audit
```

---

## 📋 Security Checklist for Production

Before deploying to real emergency services:

- [ ] Third-party security audit completed
- [ ] Penetration testing passed
- [ ] Government certification obtained
- [ ] 99.99% uptime SLA established
- [ ] Redundant backup systems deployed
- [ ] Incident response plan documented
- [ ] Data retention policy implemented
- [ ] GDPR/privacy compliance verified
- [ ] Disaster recovery tested
- [ ] 24/7 monitoring enabled

---

## 🆘 Emergency Contact

For **critical security incidents** affecting live systems:

- 📧 **Email**: security@dispatchai.com
- 📞 **Phone**: +91-XXXX-XXXXXX (24/7 hotline)
- 💬 **Slack**: #security-incidents (for team members)

**Response SLA:**
- Critical vulnerabilities: < 1 hour acknowledgment
- High severity: < 4 hours acknowledgment
- All others: < 24 hours acknowledgment

---

## 🏆 Security Hall of Fame

We recognize and thank security researchers who help make DispatchAI safer:

*List will be updated as researchers responsibly disclose vulnerabilities*

---

## 📜 Compliance & Regulations

### **Current Status:**
- ✅ OWASP Top 10 guidelines followed
- ✅ GDPR-ready data handling
- ⚠️ HIPAA compliance (in progress for medical data)

### **Future Requirements:**
- ISO 27001 certification (for government deployment)
- SOC 2 Type II compliance
- Regional emergency services certification

---

## 📚 Additional Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Node.js Security Best Practices](https://nodejs.org/en/docs/guides/security/)
- [MongoDB Security Checklist](https://docs.mongodb.com/manual/administration/security-checklist/)
- [Anthropic Claude API Security](https://docs.anthropic.com/claude/reference/security)

---

## 📝 Updates to This Policy

This security policy is reviewed and updated quarterly.

**Last Updated**: January 2025  
**Next Review**: April 2025  
**Version**: 1.0

---

<div align="center">

**🔒 Security is Everyone's Responsibility**

*If you see something, say something. Lives depend on it.*

</div>
