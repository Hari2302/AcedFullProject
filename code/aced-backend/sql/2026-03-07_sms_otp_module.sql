SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.SmsOtpToken', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.SmsOtpToken
  (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY,
    MobileNumber NVARCHAR(30) NOT NULL,
    Purpose NVARCHAR(40) NOT NULL,
    OtpCode NVARCHAR(10) NOT NULL,
    ExpiryDate DATETIME NOT NULL,
    IsUsed BIT NOT NULL CONSTRAINT DF_SmsOtpToken_IsUsed DEFAULT (0),
    CreatedDate DATETIME NOT NULL CONSTRAINT DF_SmsOtpToken_CreatedDate DEFAULT (GETDATE())
  );
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.check_constraints
  WHERE name = 'CK_SmsOtpToken_Purpose'
    AND parent_object_id = OBJECT_ID('dbo.SmsOtpToken')
)
BEGIN
  ALTER TABLE dbo.SmsOtpToken
    ADD CONSTRAINT CK_SmsOtpToken_Purpose
    CHECK (UPPER(LTRIM(RTRIM(Purpose))) IN ('STUDENT_LOGIN', 'PASSWORD_RESET'));
END
GO

IF NOT EXISTS (
  SELECT 1
  FROM sys.indexes
  WHERE name = 'IX_SmsOtpToken_Mobile_Purpose_Created'
    AND object_id = OBJECT_ID('dbo.SmsOtpToken')
)
BEGIN
  CREATE INDEX IX_SmsOtpToken_Mobile_Purpose_Created
    ON dbo.SmsOtpToken (MobileNumber, Purpose, CreatedDate DESC);
END
GO

