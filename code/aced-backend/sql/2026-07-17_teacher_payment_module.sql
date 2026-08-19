IF OBJECT_ID('dbo.TeacherPayment', 'U') IS NULL
BEGIN
  CREATE TABLE dbo.TeacherPayment (
    Id INT IDENTITY(1,1) NOT NULL PRIMARY KEY, TeacherId INT NOT NULL, Period CHAR(7) NOT NULL,
    Amount DECIMAL(12,2) NOT NULL, Status VARCHAR(24) NOT NULL, PaymentMethod VARCHAR(12) NOT NULL,
    BankAccountLast4 VARCHAR(4) NULL, PayoutId VARCHAR(100) NULL, FailureReason NVARCHAR(1000) NULL,
    CreatedBy NVARCHAR(150) NULL, IdempotencyKey VARCHAR(64) NOT NULL, CreatedDate DATETIME NOT NULL CONSTRAINT DF_TeacherPayment_CreatedDate DEFAULT GETDATE(), ProcessedAt DATETIME NULL,
    CONSTRAINT UQ_TeacherPayment_Teacher_Period UNIQUE (TeacherId, Period),
    CONSTRAINT UQ_TeacherPayment_IdempotencyKey UNIQUE (IdempotencyKey),
    CONSTRAINT FK_TeacherPayment_Teacher FOREIGN KEY (TeacherId) REFERENCES dbo.Teacher(Id),
    CONSTRAINT CK_TeacherPayment_Amount CHECK (Amount > 0)
  );
  CREATE INDEX IX_TeacherPayment_Period ON dbo.TeacherPayment(Period, Status);
END

